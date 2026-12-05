import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { useDialogo } from '@/components/dialogo';
import { MaterialSymbol } from '@/components/material-symbol';
import { profissionalDaSessao } from '@/components/perfil-profissional';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TrendChart } from '@/components/trend-chart';
import {
  formatarDataCurta,
  formatarNumero,
  idadeEm,
  pesoMaisRecente,
  PILARES_AVALIACAO,
  resultadosDoPilar,
  ultimaMedicaoPorPilar,
  type IdPilarAvaliacao,
  type Nivel,
  type Resultado,
} from '@/constants/avaliacao';
import { Radius, Spacing } from '@/constants/theme';
import { buscarCliente, excluirAvaliacao, listarAvaliacoes, type Avaliacao, type Cliente } from '@/db/queries';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { exportarPdf, htmlAvaliacao } from '@/lib/relatorios';

// Medidas que valem um gráfico de evolução quando há 2+ avaliações com elas.
const SERIES: { id: string; rotulo: string; unidade: string }[] = [
  { id: 'gordura', rotulo: '% de gordura', unidade: '%' },
  { id: 'peso', rotulo: 'Peso', unidade: 'kg' },
  { id: 'massa_magra', rotulo: 'Massa magra', unidade: 'kg' },
  { id: 'vo2', rotulo: 'VO₂ máx.', unidade: 'ml/kg/min' },
  { id: 'cmj', rotulo: 'Salto vertical (CMJ)', unidade: 'cm' },
  { id: 'supino_1rm', rotulo: '1RM supino', unidade: 'kg' },
  { id: 'agachamento_1rm', rotulo: '1RM agachamento', unidade: 'kg' },
  { id: 'fc_repouso', rotulo: 'FC de repouso', unidade: 'bpm' },
];

// Etapa 02 do ARCO: 5 pilares medidos e reavaliados ao longo do ano.
export default function AvaliacaoCliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);
  const db = useSQLiteContext();
  const theme = useTheme();
  const alertar = useDialogo();
  const { session } = useAuth();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [selecionados, setSelecionados] = useState<IdPilarAvaliacao[]>([]);
  const [aberta, setAberta] = useState<number | null>(null);
  const [gerando, setGerando] = useState(false);

  const carregar = useCallback(async () => {
    const [c, lista] = await Promise.all([buscarCliente(db, clienteId), listarAvaliacoes(db, clienteId)]);
    setCliente(c);
    setAvaliacoes(lista);
  }, [db, clienteId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const ultimas = useMemo(() => ultimaMedicaoPorPilar(avaliacoes), [avaliacoes]);

  const resultadosDe = useCallback(
    (a: Avaliacao, pilar: IdPilarAvaliacao): Resultado[] =>
      resultadosDoPilar(
        pilar,
        a.dados,
        { sexo: cliente?.sexo ?? null, idade: idadeEm(cliente?.nascimento ?? null, a.data) },
        pesoMaisRecente(avaliacoes, a.data),
      ),
    [cliente, avaliacoes],
  );

  const series = useMemo(() => {
    const cronologica = avaliacoes.slice().reverse();
    return SERIES.map((s) => {
      const pontos: { data: string; valor: number }[] = [];
      for (const a of cronologica) {
        for (const p of PILARES_AVALIACAO) {
          const r = resultadosDe(a, p.id).find((x) => x.id === s.id);
          if (r && typeof r.valor === 'number') pontos.push({ data: a.data, valor: r.valor });
        }
      }
      return { ...s, pontos };
    }).filter((s) => s.pontos.length > 1);
  }, [avaliacoes, resultadosDe]);

  function alternar(p: IdPilarAvaliacao) {
    setSelecionados((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]));
  }

  function novaAvaliacao(pilares: IdPilarAvaliacao[]) {
    router.push({ pathname: '/cliente/[id]/avaliacao-form', params: { id: String(clienteId), pilares: pilares.join(',') } });
    setSelecionados([]);
  }

  async function gerarRelatorio(a: Avaliacao) {
    if (!cliente || gerando) return;
    setGerando(true);
    try {
      await exportarPdf(htmlAvaliacao(cliente, a, avaliacoes, profissionalDaSessao(session)), `Avaliação de ${cliente.nome}`);
    } catch (e) {
      alertar('Não foi possível gerar o relatório', e instanceof Error ? e.message : String(e));
    } finally {
      setGerando(false);
    }
  }

  function opcoes(a: Avaliacao) {
    alertar(`Avaliação de ${formatarDataCurta(a.data)}`, undefined, [
      { text: 'Gerar relatório', onPress: () => gerarRelatorio(a) },
      {
        text: 'Editar',
        onPress: () => router.push({ pathname: '/cliente/[id]/avaliacao-form', params: { id: String(clienteId), avaliacao: String(a.id) } }),
      },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () =>
          alertar('Excluir avaliação', `Apaga a avaliação de ${formatarDataCurta(a.data)}. Essa ação não pode ser desfeita.`, [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Excluir',
              style: 'destructive',
              onPress: async () => {
                await excluirAvaliacao(db, a.id);
                carregar();
              },
            },
          ]),
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  const maisRecente = avaliacoes[0];
  const proxima = avaliacoes.find((a) => a.proxima_em)?.proxima_em ?? null;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBotao}>
            <MaterialSymbol name="arrow_back" size={22} color={theme.textSecondary} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <ThemedText type="label" themeColor="textMuted" numberOfLines={1}>
              Avaliação · {cliente?.nome ?? ''}
            </ThemedText>
            <ThemedText type="subtitle">Avaliação física</ThemedText>
          </View>
          <Pressable
            onPress={() => novaAvaliacao(PILARES_AVALIACAO.map((p) => p.id))}
            style={[styles.botaoNovo, { backgroundColor: theme.accent }]}
          >
            <MaterialSymbol name="add" size={18} color={theme.onAccent} />
            <ThemedText type="small" style={{ color: theme.onAccent, fontSize: 14 }}>
              Nova
            </ThemedText>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.conteudo}>
          {avaliacoes.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.datas}>
              {avaliacoes.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => setAberta(aberta === a.id ? null : a.id)}
                  onLongPress={() => opcoes(a)}
                  style={[styles.dataChip, { backgroundColor: aberta === a.id ? theme.secondary : theme.backgroundElement }]}
                >
                  <ThemedText type="smallBold" style={{ color: aberta === a.id ? theme.onSecondary : theme.text }}>
                    {formatarDataCurta(a.data)}
                  </ThemedText>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          {aberta !== null ? (
            <DetalheAvaliacao
              avaliacao={avaliacoes.find((a) => a.id === aberta)!}
              resultadosDe={resultadosDe}
              onOpcoes={opcoes}
            />
          ) : null}

          {proxima ? (
            <ThemedText type="small" themeColor="textSecondary">
              Próxima reavaliação: {formatarDataCurta(proxima)}
            </ThemedText>
          ) : null}

          <ThemedText type="label" themeColor="textMuted">
            {avaliacoes.length ? 'Toque nos pilares que deseja atualizar' : 'Nenhuma avaliação ainda. Escolha os pilares para começar'}
          </ThemedText>

          {PILARES_AVALIACAO.map((pilar) => {
            const ultima = ultimas[pilar.id];
            const resumo = ultima ? resultadosDe(ultima as Avaliacao, pilar.id).slice(0, 3) : [];
            const marcado = selecionados.includes(pilar.id);
            return (
              <Pressable
                key={pilar.id}
                onPress={() => alternar(pilar.id)}
                style={[
                  styles.card,
                  { backgroundColor: theme.backgroundElement, borderColor: marcado ? theme.accent : 'transparent' },
                ]}
              >
                <View style={styles.cardTopo}>
                  <MaterialSymbol
                    name={marcado ? 'check_box' : 'check_box_outline_blank'}
                    size={22}
                    color={marcado ? theme.accent : theme.textMuted}
                  />
                  <View style={{ flex: 1 }}>
                    <ThemedText type="smallBold">{pilar.titulo}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {resumo.length
                        ? `${resumo.map((r) => `${r.rotulo} ${formatarNumero(r.valor)}${r.unidade && r.unidade !== '%' ? ` ${r.unidade}` : r.unidade}`).join(' · ')} · ${formatarDataCurta(ultima!.data)}`
                        : pilar.descricao}
                    </ThemedText>
                  </View>
                </View>
              </Pressable>
            );
          })}

          <View style={styles.botoes}>
            <Pressable
              onPress={() => novaAvaliacao(selecionados)}
              disabled={selecionados.length === 0}
              style={[styles.botao, { backgroundColor: theme.accent, opacity: selecionados.length === 0 ? 0.4 : 1 }]}
            >
              <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                {selecionados.length === 0
                  ? 'Selecione os pilares'
                  : `Atualizar ${selecionados.length} selecionado${selecionados.length > 1 ? 's' : ''}`}
              </ThemedText>
            </Pressable>
            <Pressable
              onPress={() => novaAvaliacao(PILARES_AVALIACAO.map((p) => p.id))}
              style={[styles.botao, { backgroundColor: theme.backgroundElement }]}
            >
              <ThemedText type="smallBold">Atualizar todos</ThemedText>
            </Pressable>
          </View>

          {series.length > 0 ? (
            <View style={styles.secao}>
              <ThemedText type="subtitle">Evolução</ThemedText>
              {series.map((s) => (
                <View key={s.id} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                  <View style={styles.cardTopo}>
                    <ThemedText type="smallBold" style={{ flex: 1 }}>
                      {s.rotulo}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {s.pontos.map((p) => formatarNumero(p.valor)).join(' → ')} {s.unidade}
                    </ThemedText>
                  </View>
                  <TrendChart valores={s.pontos.map((p) => p.valor)} cor={theme.secondary} {...escalaDe(s.pontos.map((p) => p.valor))} />
                  <ThemedText type="small" themeColor="textMuted">
                    {formatarDataCurta(s.pontos[0].data)} a {formatarDataCurta(s.pontos[s.pontos.length - 1].data)}
                  </ThemedText>
                </View>
              ))}
            </View>
          ) : null}

          {maisRecente ? (
            <Pressable
              onPress={() => gerarRelatorio(avaliacoes.find((a) => a.id === aberta) ?? maisRecente)}
              disabled={gerando}
              style={[styles.botaoRelatorio, { backgroundColor: theme.backgroundElement, opacity: gerando ? 0.6 : 1 }]}
            >
              <MaterialSymbol name="picture_as_pdf" size={20} color={theme.accent} />
              <ThemedText type="smallBold">
                {gerando
                  ? 'Gerando...'
                  : `Gerar relatório da avaliação de ${formatarDataCurta((avaliacoes.find((a) => a.id === aberta) ?? maisRecente).data)}`}
              </ThemedText>
            </Pressable>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

// O TrendChart nasceu para as escalas 0–10; aqui cada medida tem sua faixa (kg, %, cm), então a
// escala acompanha os valores, com folga para a linha não colar nas bordas.
function escalaDe(valores: number[]): { min: number; max: number } {
  const menor = Math.min(...valores);
  const maior = Math.max(...valores);
  const folga = Math.max((maior - menor) * 0.25, Math.abs(maior) * 0.02, 0.5);
  return { min: menor - folga, max: maior + folga };
}

function corNivel(nivel: Nivel, theme: ReturnType<typeof useTheme>) {
  return nivel === 'bom' ? theme.accent : nivel === 'atencao' ? theme.warning : theme.danger;
}

function DetalheAvaliacao({
  avaliacao,
  resultadosDe,
  onOpcoes,
}: {
  avaliacao: Avaliacao;
  resultadosDe: (a: Avaliacao, p: IdPilarAvaliacao) => Resultado[];
  onOpcoes: (a: Avaliacao) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, gap: Spacing.three }]}>
      <View style={styles.cardTopo}>
        <ThemedText type="smallBold" style={{ flex: 1 }}>
          Avaliação de {formatarDataCurta(avaliacao.data)}
        </ThemedText>
        <Pressable onPress={() => onOpcoes(avaliacao)} hitSlop={10}>
          <MaterialSymbol name="more_vert" size={20} color={theme.textMuted} />
        </Pressable>
      </View>
      {PILARES_AVALIACAO.map((p) => {
        const res = resultadosDe(avaliacao, p.id);
        if (res.length === 0) return null;
        return (
          <View key={p.id} style={{ gap: Spacing.one }}>
            <ThemedText type="label" themeColor="textMuted">
              {p.titulo}
            </ThemedText>
            {res.map((r) => (
              <View key={r.id} style={styles.resultadoLinha}>
                <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>
                  {r.rotulo}
                </ThemedText>
                <ThemedText type="smallBold">
                  {formatarNumero(r.valor)} {r.unidade}
                </ThemedText>
                {r.classificacao ? (
                  <ThemedText type="small" style={{ color: corNivel(r.classificacao.nivel, theme), minWidth: 90, textAlign: 'right' }}>
                    {r.classificacao.texto}
                  </ThemedText>
                ) : null}
              </View>
            ))}
          </View>
        );
      })}
      {avaliacao.metas ? (
        <ThemedText type="small" themeColor="textSecondary">
          Metas: {avaliacao.metas}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBotao: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  botaoNovo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.three,
    minHeight: 40,
    borderRadius: Radius.md,
  },
  conteudo: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 720 : undefined,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  datas: { gap: Spacing.two },
  dataChip: { paddingHorizontal: Spacing.three, minHeight: 40, borderRadius: Radius.pill, justifyContent: 'center' },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two, borderWidth: 1, borderColor: 'transparent' },
  cardTopo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  botoes: { flexDirection: 'row', gap: Spacing.two },
  botao: { flex: 1, minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.two },
  secao: { gap: Spacing.two },
  resultadoLinha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  botaoRelatorio: {
    flexDirection: 'row',
    gap: Spacing.two,
    minHeight: 52,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
});
