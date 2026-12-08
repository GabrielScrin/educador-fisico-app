import { useCallback, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { CabecalhoTela } from '@/components/cabecalho-tela';
import { Recordes } from '@/components/recordes';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TrendChart } from '@/components/trend-chart';
import { formatarDataCurta } from '@/constants/avaliacao';
import { intensidadePorIndice, referenciaIndividual } from '@/constants/prontidao';
import { Radius, Spacing } from '@/constants/theme';
import {
  buscarCliente,
  listarProntidoes,
  listarSessoesPorCliente,
  type Cliente,
  type Prontidao,
  type ResumoSessao,
} from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';

function fmt(n: number, casas = 1): string {
  return n.toFixed(casas).replace('.', ',');
}

// Etapa 07 do ARCO: progresso do cliente — prontidão (bem-estar, CMJ, VFC) e percepção de esforço
// e dor das sessões, sempre a partir do que foi registrado.
export default function ProgressoCliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);
  const db = useSQLiteContext();
  const theme = useTheme();
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [prontidoes, setProntidoes] = useState<Prontidao[]>([]);
  const [sessoes, setSessoes] = useState<ResumoSessao[]>([]);

  useFocusEffect(
    useCallback(() => {
      buscarCliente(db, clienteId).then(setCliente);
      listarProntidoes(db, clienteId).then(setProntidoes);
      listarSessoesPorCliente(db, clienteId).then(setSessoes);
    }, [db, clienteId]),
  );

  // Cronológico (mais antigo primeiro), últimas 30 medidas de cada modalidade.
  const serie = useMemo(() => {
    const por = (tipo: Prontidao['tipo']) => prontidoes.filter((p) => p.tipo === tipo).slice(0, 30).reverse();
    return { bem_estar: por('bem_estar'), cmj: por('cmj'), vfc: por('vfc') };
  }, [prontidoes]);

  const finalizadas = useMemo(() => sessoes.filter((s) => s.finalizada_em).slice(0, 30).reverse(), [sessoes]);
  const esforco = finalizadas.map((s) => s.media_omni ?? s.media_borg).filter((v): v is number => v !== null);
  const dor = finalizadas.map((s) => s.media_dor).filter((v): v is number => v !== null);

  const bem = serie.bem_estar.map((p) => p.valor);
  const faixas = { alta: 0, ajustar: 0, reduzir: 0 };
  for (const v of bem) faixas[intensidadePorIndice(v)]++;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <CabecalhoTela cima={`Progresso · ${cliente?.nome ?? ''}`} titulo="Força, prontidão e esforço" />
        <ScrollView contentContainerStyle={styles.conteudo}>
          <Recordes clienteId={clienteId} />

          <Bloco titulo="Índice de bem-estar" subtitulo={bem.length ? `${bem.length} registros · último ${formatarDataCurta(serie.bem_estar[bem.length - 1].data)}` : undefined}>
            {bem.length === 0 ? (
              <Vazio />
            ) : (
              <>
                <TrendChart valores={bem} cor={theme.warning} min={0} max={100} />
                <View style={styles.faixas}>
                  <Faixa cor={theme.accent} rotulo="≥ 80%" n={faixas.alta} />
                  <Faixa cor={theme.warning} rotulo="60–79%" n={faixas.ajustar} />
                  <Faixa cor={theme.danger} rotulo="< 60%" n={faixas.reduzir} />
                </View>
                <ThemedText type="small" themeColor="textSecondary">
                  Média {fmt(bem.reduce((a, b) => a + b, 0) / bem.length, 0)}% · último {Math.round(bem[bem.length - 1])}%
                </ThemedText>
              </>
            )}
          </Bloco>

          <GraficoReferencia titulo="Salto vertical (CMJ)" unidade="cm" cor={theme.secondary} registros={serie.cmj} />
          <GraficoReferencia titulo="VFC (lnRMSSD)" unidade="" cor={theme.accent} registros={serie.vfc} />

          <Bloco titulo="Esforço das sessões" subtitulo={finalizadas.length ? `${finalizadas.length} sessões` : undefined}>
            {esforco.length < 2 ? (
              <ThemedText type="small" themeColor="textMuted">
                Precisa de ao menos 2 sessões com esforço registrado.
              </ThemedText>
            ) : (
              <>
                <TrendChart valores={esforco} cor={theme.accent} />
                <ThemedText type="small" themeColor="textSecondary">
                  Média por sessão (OMNI-RES ou Borg), de 0 a 10. Último: {fmt(esforco[esforco.length - 1])}
                </ThemedText>
              </>
            )}
          </Bloco>

          <Bloco titulo="Dor das sessões">
            {dor.length < 2 ? (
              <ThemedText type="small" themeColor="textMuted">
                Precisa de ao menos 2 sessões com dor registrada.
              </ThemedText>
            ) : (
              <>
                <TrendChart valores={dor} cor={theme.danger} />
                <ThemedText type="small" themeColor="textSecondary">
                  Média por sessão (NPRS), de 0 a 10. Último: {fmt(dor[dor.length - 1])}
                </ThemedText>
              </>
            )}
          </Bloco>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function GraficoReferencia({ titulo, unidade, cor, registros }: { titulo: string; unidade: string; cor: string; registros: Prontidao[] }) {
  const valores = registros.map((r) => r.valor);
  const ref = referenciaIndividual(valores);
  const min = valores.length ? Math.floor(Math.min(...valores) - 1) : 0;
  const max = valores.length ? Math.ceil(Math.max(...valores) + 1) : 1;
  return (
    <Bloco titulo={titulo} subtitulo={valores.length ? `${valores.length} ${valores.length === 1 ? "medida" : "medidas"}` : undefined}>
      {valores.length === 0 ? (
        <Vazio />
      ) : (
        <>
          <TrendChart valores={valores} cor={cor} min={min} max={max} />
          <ThemedText type="small" themeColor="textSecondary">
            Último {fmt(valores[valores.length - 1])} {unidade}
            {ref ? ` · média ${fmt(ref.media)} · DP ${fmt(ref.dp)} · CV ${Math.round(ref.cv)}%` : ' · poucas medidas para média e DP'}
          </ThemedText>
        </>
      )}
    </Bloco>
  );
}

function Bloco({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View>
        <ThemedText type="subtitle">{titulo}</ThemedText>
        {subtitulo ? (
          <ThemedText type="small" themeColor="textMuted">
            {subtitulo}
          </ThemedText>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Vazio() {
  return (
    <ThemedText type="small" themeColor="textMuted">
      Nenhuma medida ainda. Registre em Calendário → Prontidão.
    </ThemedText>
  );
}

function Faixa({ cor, rotulo, n }: { cor: string; rotulo: string; n: number }) {
  return (
    <View style={styles.faixa}>
      <View style={[styles.ponto, { backgroundColor: cor }]} />
      <ThemedText type="small" themeColor="textSecondary">
        {rotulo}: {n}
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
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  faixas: { flexDirection: 'row', gap: Spacing.three },
  faixa: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ponto: { width: 10, height: 10, borderRadius: 5 },
});
