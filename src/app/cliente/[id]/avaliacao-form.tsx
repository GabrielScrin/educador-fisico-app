import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { lerNumero } from '@/components/campos-cliente';
import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  formatarDataCurta,
  hojeIso,
  idadeEm,
  lerDataBr,
  pesoMaisRecente,
  PILARES_AVALIACAO,
  resultadosDoPilar,
  type CampoAvaliacao,
  type IdPilarAvaliacao,
} from '@/constants/avaliacao';
import { Radius, Spacing } from '@/constants/theme';
import {
  buscarAvaliacao,
  buscarCliente,
  listarAvaliacoes,
  salvarAvaliacao,
  type Avaliacao,
  type Cliente,
  type DadosAvaliacao,
} from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';

type Valores = Record<string, string>; // `${pilar}.${campo}` -> texto digitado

function mascaraData(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

// Nova avaliação (params.pilares = "composicao,forca") ou edição (params.avaliacao = id).
export default function FormularioAvaliacao() {
  const params = useLocalSearchParams<{ id: string; pilares?: string; avaliacao?: string }>();
  const clienteId = Number(params.id);
  const avaliacaoId = params.avaliacao ? Number(params.avaliacao) : null;
  const db = useSQLiteContext();
  const theme = useTheme();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [historico, setHistorico] = useState<Avaliacao[]>([]);
  const [pilares, setPilares] = useState<IdPilarAvaliacao[]>([]);
  const [valores, setValores] = useState<Valores>({});
  const [data, setData] = useState(formatarDataCurta(hojeIso()));
  const [metas, setMetas] = useState('');
  const [proxima, setProxima] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    (async () => {
      const [c, lista] = await Promise.all([buscarCliente(db, clienteId), listarAvaliacoes(db, clienteId)]);
      setCliente(c);
      setHistorico(lista);
      if (avaliacaoId) {
        const a = await buscarAvaliacao(db, avaliacaoId);
        if (a) {
          const ids = PILARES_AVALIACAO.map((p) => p.id).filter((p) => a.dados[p]);
          setPilares(ids.length ? ids : PILARES_AVALIACAO.map((p) => p.id));
          const v: Valores = {};
          for (const [pilar, medidas] of Object.entries(a.dados)) {
            for (const [campo, valor] of Object.entries(medidas)) v[`${pilar}.${campo}`] = String(valor).replace('.', ',');
          }
          setValores(v);
          setData(formatarDataCurta(a.data));
          setMetas(a.metas ?? '');
          setProxima(a.proxima_em ? formatarDataCurta(a.proxima_em) : '');
        }
      } else {
        const pedidos = (params.pilares ?? '').split(',').filter(Boolean) as IdPilarAvaliacao[];
        setPilares(pedidos.length ? pedidos : PILARES_AVALIACAO.map((p) => p.id));
        // A altura muda pouco: já vem preenchida com a do cadastro.
        if (c?.altura_cm) setValores({ 'composicao.altura': String(c.altura_cm).replace('.', ',') });
      }
      setCarregado(true);
    })();
  }, [db, clienteId, avaliacaoId, params.pilares]);

  const dados: DadosAvaliacao = useMemo(() => {
    const out: DadosAvaliacao = {};
    for (const pilar of PILARES_AVALIACAO) {
      if (!pilares.includes(pilar.id)) continue;
      const medidas: Record<string, number | string> = {};
      for (const campo of pilar.campos) {
        const texto = valores[`${pilar.id}.${campo.id}`]?.trim();
        if (!texto) continue;
        if (campo.tipo === 'numero') {
          const n = lerNumero(texto);
          if (n !== null) medidas[campo.id] = n;
        } else {
          medidas[campo.id] = texto;
        }
      }
      if (Object.keys(medidas).length > 0) out[pilar.id] = medidas;
    }
    return out;
  }, [pilares, valores]);

  async function salvar() {
    if (salvando) return;
    const dataIso = lerDataBr(data);
    if (!dataIso) return setErro('Data da avaliação inválida. Use DD/MM/AAAA.');
    const proximaIso = proxima.trim() ? lerDataBr(proxima) : null;
    if (proxima.trim() && !proximaIso) return setErro('Data da próxima reavaliação inválida.');
    if (Object.keys(dados).length === 0 && !metas.trim()) return setErro('Preencha ao menos uma medida.');
    setErro(null);
    setSalvando(true);
    await salvarAvaliacao(db, {
      id: avaliacaoId ?? undefined,
      cliente_id: clienteId,
      data: dataIso,
      dados,
      metas: metas || null,
      proxima_em: proximaIso,
    });
    router.back();
  }

  function set(chave: string, texto: string) {
    setValores((v) => ({ ...v, [chave]: texto }));
  }

  if (!carregado) return <ThemedView style={styles.container} />;

  const dataIso = lerDataBr(data) ?? hojeIso();
  const ctx = { sexo: cliente?.sexo ?? null, idade: idadeEm(cliente?.nascimento ?? null, dataIso) };
  const pesoAtual = typeof dados.composicao?.peso === 'number' ? dados.composicao.peso : pesoMaisRecente(historico, dataIso);
  const input = [styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <View style={{ flex: 1 }}>
            <ThemedText type="label" themeColor="textMuted" numberOfLines={1}>
              Avaliação física · {cliente?.nome ?? ''}
            </ThemedText>
            <ThemedText type="subtitle">{avaliacaoId ? 'Editar avaliação' : 'Nova avaliação'}</ThemedText>
          </View>
          <Pressable onPress={() => router.back()} hitSlop={12} style={[styles.headerBotao, { backgroundColor: theme.backgroundElement }]}>
            <MaterialSymbol name="close" size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          <View style={styles.campo}>
            <ThemedText type="label" themeColor="textMuted">
              Data da avaliação
            </ThemedText>
            <TextInput value={data} onChangeText={(t) => setData(mascaraData(t))} keyboardType="number-pad" style={[input, { width: 160 }]} />
          </View>

          {(!cliente?.sexo || !cliente?.nascimento) && pilares.includes('composicao') ? (
            <View style={[styles.aviso, { backgroundColor: theme.backgroundSelected }]}>
              <MaterialSymbol name="info" size={18} color={theme.warning} />
              <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>
                Para calcular o % de gordura, preencha sexo e data de nascimento no cadastro do cliente.
              </ThemedText>
            </View>
          ) : null}

          {PILARES_AVALIACAO.filter((p) => pilares.includes(p.id)).map((pilar) => {
            const resultados = resultadosDoPilar(pilar.id, dados, ctx, pesoAtual);
            const calculados = resultados.filter((r) => !pilar.campos.some((c) => c.id === r.id));
            return (
              <View key={pilar.id} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="label" themeColor="textMuted">
                  Pilar {pilar.numero}
                </ThemedText>
                <ThemedText type="subtitle">{pilar.titulo}</ThemedText>
                {agrupar(pilar.campos).map(([grupo, campos]) => (
                  <View key={grupo ?? campos[0].id} style={styles.grupo}>
                    {grupo ? (
                      <ThemedText type="smallBold" themeColor="textSecondary">
                        {grupo}
                      </ThemedText>
                    ) : null}
                    <View style={styles.camposLinha}>
                      {campos.map((campo) => (
                        <CampoMedida
                          key={campo.id}
                          campo={campo}
                          valor={valores[`${pilar.id}.${campo.id}`] ?? ''}
                          onChange={(t) => set(`${pilar.id}.${campo.id}`, t)}
                          emGrupo={!!grupo}
                        />
                      ))}
                    </View>
                  </View>
                ))}
                {calculados.length > 0 ? (
                  <View style={[styles.calculados, { backgroundColor: theme.backgroundSelected }]}>
                    <ThemedText type="label" themeColor="textMuted">
                      Calculado
                    </ThemedText>
                    {calculados.map((r) => (
                      <View key={r.id} style={styles.calculadoLinha}>
                        <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>
                          {r.rotulo}
                        </ThemedText>
                        <ThemedText type="smallBold">
                          {String(r.valor).replace('.', ',')} {r.unidade}
                        </ThemedText>
                        {r.classificacao ? (
                          <ThemedText
                            type="small"
                            style={{ color: r.classificacao.nivel === 'bom' ? theme.accent : r.classificacao.nivel === 'atencao' ? theme.warning : theme.danger }}
                          >
                            {r.classificacao.texto}
                          </ThemedText>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}

          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="subtitle">Metas e reavaliação</ThemedText>
            <TextInput
              value={metas}
              onChangeText={setMetas}
              placeholder="Metas até a próxima avaliação"
              placeholderTextColor={theme.textMuted}
              multiline
              style={[styles.input, styles.multilinha, { backgroundColor: theme.backgroundSelected, color: theme.text }]}
            />
            <View style={styles.campo}>
              <ThemedText type="label" themeColor="textMuted">
                Próxima reavaliação
              </ThemedText>
              <TextInput
                value={proxima}
                onChangeText={(t) => setProxima(mascaraData(t))}
                placeholder="DD/MM/AAAA"
                placeholderTextColor={theme.textMuted}
                keyboardType="number-pad"
                style={[styles.input, { width: 160, backgroundColor: theme.backgroundSelected, color: theme.text }]}
              />
            </View>
          </View>

          {erro ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {erro}
            </ThemedText>
          ) : null}
        </ScrollView>

        <View style={[styles.rodape, { borderTopColor: theme.border }]}>
          <Pressable onPress={salvar} disabled={salvando} style={[styles.botao, { backgroundColor: theme.accent, opacity: salvando ? 0.6 : 1 }]}>
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              Salvar avaliação
            </ThemedText>
          </Pressable>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

function agrupar(campos: CampoAvaliacao[]): [string | undefined, CampoAvaliacao[]][] {
  const out: [string | undefined, CampoAvaliacao[]][] = [];
  for (const c of campos) {
    const ultimo = out[out.length - 1];
    if (ultimo && ultimo[0] === c.grupo && c.grupo !== undefined) ultimo[1].push(c);
    else out.push([c.grupo, [c]]);
  }
  return out;
}

function CampoMedida({
  campo,
  valor,
  onChange,
  emGrupo,
}: {
  campo: CampoAvaliacao;
  valor: string;
  onChange: (t: string) => void;
  emGrupo: boolean;
}) {
  const theme = useTheme();
  const input = [styles.input, { backgroundColor: theme.backgroundSelected, color: theme.text }];
  // Dentro de um grupo, o rótulo do grupo já diz o contexto ("Supino") — mostra só o que muda.
  const rotulo = emGrupo && campo.rotulo.includes(': ') ? campo.rotulo.split(': ')[1] : campo.rotulo;

  if (campo.tipo === 'opcao') {
    return (
      <View style={[styles.campo, { width: '100%' }]}>
        <ThemedText type="label" themeColor="textMuted">
          {rotulo}
        </ThemedText>
        <View style={styles.chips}>
          {campo.opcoes.map((o) => {
            const ativo = valor === o;
            return (
              <Pressable
                key={o}
                onPress={() => onChange(ativo ? '' : o)}
                style={[styles.chip, { backgroundColor: ativo ? theme.accent : theme.backgroundSelected }]}
              >
                <ThemedText type="small" style={{ color: ativo ? theme.onAccent : theme.text, fontSize: 14 }}>
                  {o}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }
  if (campo.tipo === 'texto') {
    return (
      <View style={[styles.campo, { width: '100%' }]}>
        <ThemedText type="label" themeColor="textMuted">
          {rotulo}
        </ThemedText>
        <TextInput value={valor} onChangeText={onChange} style={input} placeholderTextColor={theme.textMuted} placeholder="—" />
      </View>
    );
  }
  return (
    <View style={[styles.campo, styles.campoNumero]}>
      <ThemedText type="label" themeColor="textMuted" numberOfLines={2}>
        {rotulo}
        {campo.unidade ? ` (${campo.unidade})` : ''}
      </ThemedText>
      <TextInput
        value={valor}
        onChangeText={(t) => onChange(t.replace(/[^0-9.,]/g, ''))}
        keyboardType="decimal-pad"
        placeholder="—"
        placeholderTextColor={theme.textMuted}
        style={input}
      />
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
  headerBotao: { width: 36, height: 36, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  conteudo: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 720 : undefined,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.three },
  grupo: { gap: Spacing.two },
  camposLinha: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  campo: { gap: Spacing.one },
  campoNumero: { flexGrow: 1, flexBasis: 140, maxWidth: '100%' },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, fontSize: 16 },
  multilinha: { minHeight: 72, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: Radius.md, justifyContent: 'center' },
  calculados: { borderRadius: Radius.md, padding: Spacing.three, gap: Spacing.two },
  calculadoLinha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  aviso: { flexDirection: 'row', gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.md, alignItems: 'center' },
  rodape: { padding: Spacing.three, borderTopWidth: StyleSheet.hairlineWidth },
  botao: { minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
});
