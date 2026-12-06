import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { CabecalhoTela } from '@/components/cabecalho-tela';
import { useDialogo } from '@/components/dialogo';
import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { formatarDataCurta, hojeIso } from '@/constants/avaliacao';
import { MODALIDADES } from '@/constants/prontidao';
import { Radius, Spacing } from '@/constants/theme';
import { resumoTreino, ROTULO_TIPO } from '@/constants/treino';
import {
  buscarCliente,
  duplicarTreino,
  listarProntidoesPorPeriodo,
  listarTreinosPorPeriodo,
  type Cliente,
  type Prontidao,
  type Treino,
} from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const DIAS_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function iso(ano: number, mes: number, dia: number): string {
  return `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function somarDias(dataIso: string, dias: number): string {
  const d = new Date(`${dataIso}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return iso(d.getFullYear(), d.getMonth(), d.getDate());
}

// Etapas 03 e 04 do ARCO: o calendário do cliente organiza os treinos; cada dia abre a prescrição
// (força ou aeróbio) e a prontidão daquele dia.
export default function CalendarioCliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);
  const db = useSQLiteContext();
  const theme = useTheme();
  const alertar = useDialogo();

  const hoje = hojeIso();
  const [ano, setAno] = useState(Number(hoje.slice(0, 4)));
  const [mes, setMes] = useState(Number(hoje.slice(5, 7)) - 1);
  const [selecionado, setSelecionado] = useState(hoje);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [treinos, setTreinos] = useState<Treino[]>([]);
  const [prontidoes, setProntidoes] = useState<Prontidao[]>([]);

  const ultimoDia = new Date(ano, mes + 1, 0).getDate();
  const deslocamento = new Date(ano, mes, 1).getDay();

  const carregar = useCallback(async () => {
    const de = iso(ano, mes, 1);
    const ate = iso(ano, mes, ultimoDia);
    const [c, t, p] = await Promise.all([
      buscarCliente(db, clienteId),
      listarTreinosPorPeriodo(db, clienteId, de, ate),
      listarProntidoesPorPeriodo(db, clienteId, de, ate),
    ]);
    setCliente(c);
    setTreinos(t);
    setProntidoes(p);
  }, [db, clienteId, ano, mes, ultimoDia]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const porDia = useMemo(() => {
    const m = new Map<string, { forca: boolean; aerobio: boolean; prontidao: boolean }>();
    const pegar = (d: string) => m.get(d) ?? { forca: false, aerobio: false, prontidao: false };
    for (const t of treinos) m.set(t.data, { ...pegar(t.data), [t.tipo]: true });
    for (const p of prontidoes) m.set(p.data, { ...pegar(p.data), prontidao: true });
    return m;
  }, [treinos, prontidoes]);

  function mudarMes(delta: number) {
    const d = new Date(ano, mes + delta, 1);
    setAno(d.getFullYear());
    setMes(d.getMonth());
  }

  const treinosDoDia = treinos.filter((t) => t.data === selecionado);
  const prontidoesDoDia = prontidoes.filter((p) => p.data === selecionado);

  async function repetir(t: Treino) {
    const novaData = somarDias(t.data, 7);
    await duplicarTreino(db, t.id, novaData);
    alertar('Treino copiado', `Repetido para ${formatarDataCurta(novaData)}.`);
    carregar();
  }

  function abrirTreino(params: { data?: string; tipo?: string; treino?: string }) {
    router.push({ pathname: '/cliente/[id]/treino-form', params: { id: String(clienteId), ...params } });
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <CabecalhoTela cima={`Calendário · ${cliente?.nome ?? ''}`} titulo="Treinos e prontidão" />
        <ScrollView contentContainerStyle={styles.conteudo}>
          <View style={styles.mesLinha}>
            <Pressable onPress={() => mudarMes(-1)} hitSlop={10} style={styles.mesBotao}>
              <MaterialSymbol name="chevron_left" size={24} color={theme.textSecondary} />
            </Pressable>
            <ThemedText type="subtitle" style={{ flex: 1, textAlign: 'center' }}>
              {MESES[mes]} {ano}
            </ThemedText>
            <Pressable onPress={() => mudarMes(1)} hitSlop={10} style={styles.mesBotao}>
              <MaterialSymbol name="chevron_right" size={24} color={theme.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.grade}>
            {DIAS_SEMANA.map((d, i) => (
              <View key={`h${i}`} style={styles.celula}>
                <ThemedText type="label" themeColor="textMuted">
                  {d}
                </ThemedText>
              </View>
            ))}
            {Array.from({ length: deslocamento }, (_, i) => (
              <View key={`v${i}`} style={styles.celula} />
            ))}
            {Array.from({ length: ultimoDia }, (_, i) => {
              const dia = i + 1;
              const data = iso(ano, mes, dia);
              const marca = porDia.get(data);
              const ativo = data === selecionado;
              return (
                <Pressable key={data} onPress={() => setSelecionado(data)} style={styles.celula}>
                  <View
                    style={[
                      styles.dia,
                      { backgroundColor: ativo ? theme.accent : 'transparent', borderColor: data === hoje ? theme.accent : 'transparent' },
                    ]}
                  >
                    <ThemedText type="smallBold" style={{ color: ativo ? theme.onAccent : theme.text }}>
                      {dia}
                    </ThemedText>
                    <View style={styles.pontos}>
                      {marca?.forca && <View style={[styles.ponto, { backgroundColor: ativo ? theme.onAccent : theme.accent }]} />}
                      {marca?.aerobio && <View style={[styles.ponto, { backgroundColor: ativo ? theme.onAccent : theme.secondary }]} />}
                      {marca?.prontidao && <View style={[styles.ponto, { backgroundColor: ativo ? theme.onAccent : theme.warning }]} />}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.legenda}>
            <Legenda cor={theme.accent} texto="Força" />
            <Legenda cor={theme.secondary} texto="Aeróbio" />
            <Legenda cor={theme.warning} texto="Prontidão" />
          </View>

          <ThemedText type="subtitle">{formatarDataCurta(selecionado)}</ThemedText>

          {treinosDoDia.length === 0 ? (
            <ThemedText type="small" themeColor="textMuted">
              Nenhum treino neste dia.
            </ThemedText>
          ) : (
            treinosDoDia.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => abrirTreino({ treino: String(t.id) })}
                style={[styles.card, { backgroundColor: theme.backgroundElement }]}
              >
                <View style={styles.cardTopo}>
                  <MaterialSymbol
                    name={t.tipo === 'forca' ? 'fitness_center' : 'directions_run'}
                    size={20}
                    color={t.tipo === 'forca' ? theme.accent : theme.secondary}
                  />
                  <View style={{ flex: 1 }}>
                    <ThemedText type="smallBold">{t.titulo || `Treino de ${ROTULO_TIPO[t.tipo].toLowerCase()}`}</ThemedText>
                    <ThemedText type="small" themeColor="textMuted">
                      {ROTULO_TIPO[t.tipo]} · {resumoTreino(t.tipo, t.dados)}
                    </ThemedText>
                  </View>
                  <Pressable onPress={() => repetir(t)} hitSlop={10} accessibilityLabel="Repetir daqui a 7 dias">
                    <MaterialSymbol name="content_copy" size={20} color={theme.textMuted} />
                  </Pressable>
                </View>
              </Pressable>
            ))
          )}

          <View style={styles.acoes}>
            <Pressable onPress={() => abrirTreino({ data: selecionado, tipo: 'forca' })} style={[styles.botao, { backgroundColor: theme.accent }]}>
              <MaterialSymbol name="add" size={20} color={theme.onAccent} />
              <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                Força
              </ThemedText>
            </Pressable>
            <Pressable onPress={() => abrirTreino({ data: selecionado, tipo: 'aerobio' })} style={[styles.botao, { backgroundColor: theme.secondary }]}>
              <MaterialSymbol name="add" size={20} color={theme.onSecondary} />
              <ThemedText type="smallBold" style={{ color: theme.onSecondary }}>
                Aeróbio
              </ThemedText>
            </Pressable>
          </View>

          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <View style={styles.cardTopo}>
              <MaterialSymbol name="ecg_heart" size={20} color={theme.warning} />
              <ThemedText type="smallBold" style={{ flex: 1 }}>
                Prontidão do dia
              </ThemedText>
            </View>
            {prontidoesDoDia.length === 0 ? (
              <ThemedText type="small" themeColor="textMuted">
                Nenhuma medida registrada.
              </ThemedText>
            ) : (
              prontidoesDoDia.map((p) => {
                const m = MODALIDADES.find((x) => x.id === p.tipo);
                return (
                  <ThemedText key={p.id} type="small" themeColor="textSecondary">
                    {m?.titulo}: {String(p.valor).replace('.', ',')} {m?.unidade}
                  </ThemedText>
                );
              })
            )}
            <Pressable
              onPress={() => router.push({ pathname: '/cliente/[id]/prontidao', params: { id: String(clienteId), data: selecionado } })}
              hitSlop={8}
              style={{ alignSelf: 'flex-end' }}
            >
              <ThemedText type="small" style={{ color: theme.accent, fontSize: 14 }}>
                {prontidoesDoDia.length ? 'Abrir prontidão' : 'Medir prontidão'}
              </ThemedText>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function Legenda({ cor, texto }: { cor: string; texto: string }) {
  return (
    <View style={styles.legendaItem}>
      <View style={[styles.ponto, { backgroundColor: cor }]} />
      <ThemedText type="label" themeColor="textMuted">
        {texto}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  conteudo: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 720 : undefined,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  mesLinha: { flexDirection: 'row', alignItems: 'center' },
  mesBotao: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grade: { flexDirection: 'row', flexWrap: 'wrap' },
  celula: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 2 },
  dia: { width: 44, height: 48, borderRadius: Radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  pontos: { flexDirection: 'row', gap: 2, height: 6 },
  ponto: { width: 6, height: 6, borderRadius: 3 },
  legenda: { flexDirection: 'row', gap: Spacing.three, justifyContent: 'center' },
  legendaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  cardTopo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  acoes: { flexDirection: 'row', gap: Spacing.two },
  botao: { flex: 1, minHeight: 48, borderRadius: Radius.lg, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
});
