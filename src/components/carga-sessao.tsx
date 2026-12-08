import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { idadeEm, pesoMaisRecente } from '@/constants/avaliacao';
import {
  caloriasKeytel,
  cargaExternaExecutada,
  cargaExternaPrescrita,
  fcMaxima,
  percentualFcMax,
  tempoPorZona,
  ZONAS_FC,
  type CargaExterna,
} from '@/constants/monitoramento';
import { Radius, Spacing } from '@/constants/theme';
import { listarAvaliacoes, listarSeriesDaSessao, listarTreinosPorPeriodo, type Cliente, type Leitura, type Sessao } from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';

function dataLocal(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function minutos(segundos: number): string {
  return `${Math.round(segundos / 60)} min`;
}

// Etapa 06 do ARCO no resumo da sessão: carga interna (FC em % da máxima, tempo por zona,
// calorias estimadas) e carga externa (volume do treino de força prescrito para o dia).
export function CargaSessao({ cliente, sessao, leituras }: { cliente: Cliente | null; sessao: Sessao | null; leituras: Leitura[] }) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [pesoKg, setPesoKg] = useState<number | null>(null);
  const [externa, setExterna] = useState<CargaExterna | null>(null);
  const [executada, setExecutada] = useState<CargaExterna | null>(null);
  const data = sessao ? dataLocal(sessao.iniciada_em) : null;

  useEffect(() => {
    if (!cliente || !data) return;
    (async () => {
      const [avaliacoes, treinos] = await Promise.all([listarAvaliacoes(db, cliente.id), listarTreinosPorPeriodo(db, cliente.id, data, data)]);
      setPesoKg(pesoMaisRecente(avaliacoes, data));
      const exercicios = treinos.filter((t) => t.tipo === 'forca').flatMap((t) => t.dados.exercicios ?? []);
      setExterna(exercicios.some((e) => e.nome.trim()) ? cargaExternaPrescrita(exercicios) : null);
      if (sessao) {
        const series = await listarSeriesDaSessao(db, sessao.uuid);
        setExecutada(series.length > 0 ? cargaExternaExecutada(series) : null);
      }
    })();
  }, [db, cliente, data, sessao]);

  const fc = leituras.filter((l) => l.tipo === 'fc');
  const idade = cliente && data ? idadeEm(cliente.nascimento, data) : null;
  const fcMax = idade !== null ? fcMaxima(idade) : null;
  const interna = fc.length > 0 && sessao && fcMax ? calcularInterna() : null;

  function calcularInterna() {
    const valores = fc.map((l) => l.valor);
    const media = valores.reduce((a, b) => a + b, 0) / valores.length;
    const pico = Math.max(...valores);
    const fim = sessao!.finalizada_em ?? new Date().toISOString();
    const tempo = tempoPorZona(fc, fcMax!, fim);
    const duracaoMin = Math.max(0, (Date.parse(fim) - Date.parse(sessao!.iniciada_em)) / 60000);
    const kcal =
      pesoKg && idade !== null && cliente?.sexo
        ? caloriasKeytel({ fcMedia: media, pesoKg, idade, sexo: cliente.sexo, minutos: duracaoMin })
        : null;
    return { media, pico, tempo, kcal };
  }

  if (!interna && !externa && !executada && fc.length === 0) return null;

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.titulo}>
        <MaterialSymbol name="monitoring" size={18} color={theme.secondary} />
        <ThemedText type="subtitle" style={{ flex: 1 }}>
          Carga da sessão
        </ThemedText>
      </View>

      <ThemedText type="label" themeColor="textMuted">
        CARGA INTERNA
      </ThemedText>
      {interna && fcMax ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            FC média {Math.round(interna.media)} bpm ({Math.round(percentualFcMax(interna.media, fcMax))}% da FC máx.) · pico {Math.round(interna.pico)} bpm ({Math.round(percentualFcMax(interna.pico, fcMax))}%) · FC máx. estimada {fcMax} bpm
          </ThemedText>
          {interna.tempo.total > 0 && (
            <View style={{ gap: 6 }}>
              {ZONAS_FC.map((z) => {
                const seg = interna.tempo.zonas[z.id];
                const pct = (seg / interna.tempo.total) * 100;
                return (
                  <View key={z.id} style={styles.zonaLinha}>
                    <ThemedText type="small" style={{ width: 28 }}>
                      {z.id}
                    </ThemedText>
                    <View style={[styles.barraFundo, { backgroundColor: theme.backgroundSelected }]}>
                      <View style={[styles.barra, { width: `${pct}%`, backgroundColor: z.id >= 'Z4' ? theme.warning : theme.secondary }]} />
                    </View>
                    <ThemedText type="small" themeColor="textMuted" style={{ width: 56, textAlign: 'right' }}>
                      {minutos(seg)}
                    </ThemedText>
                  </View>
                );
              })}
            </View>
          )}
          {interna.kcal !== null ? (
            <ThemedText type="small" themeColor="textSecondary">
              Calorias estimadas: {interna.kcal} kcal
            </ThemedText>
          ) : (
            <ThemedText type="small" themeColor="textMuted">
              Para estimar calorias, registre o peso na avaliação física e o sexo do cliente.
            </ThemedText>
          )}
          <ThemedText type="small" themeColor="textMuted">
            Tempo por zona e calorias são estimativas a partir das leituras de FC registradas.
          </ThemedText>
        </>
      ) : (
        <ThemedText type="small" themeColor="textMuted">
          {fc.length === 0 ? 'Sem leituras de FC nesta sessão.' : 'Informe a data de nascimento do cliente para ver zonas e % da FC máxima.'}
        </ThemedText>
      )}

      {executada ? (
        <>
          <ThemedText type="label" themeColor="textMuted" style={{ marginTop: Spacing.two }}>
            CARGA EXTERNA EXECUTADA
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {executada.exercicios} {executada.exercicios === 1 ? 'exercício' : 'exercícios'} · {executada.series} {executada.series === 1 ? 'série' : 'séries'} · {executada.repeticoes} repetições
            {executada.volumeKg > 0 ? ` · volume ${Math.round(executada.volumeKg).toLocaleString('pt-BR')} kg` : ''}
            {externa && externa.volumeKg > 0 ? ` (${Math.round((executada.volumeKg / externa.volumeKg) * 100)}% do prescrito)` : ''}
          </ThemedText>
        </>
      ) : null}

      {externa ? (
        <>
          <ThemedText type="label" themeColor="textMuted" style={{ marginTop: Spacing.two }}>
            CARGA EXTERNA (PRESCRITA PARA O DIA)
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {externa.exercicios} {externa.exercicios === 1 ? 'exercício' : 'exercícios'} · {externa.series} {externa.series === 1 ? 'série' : 'séries'} · {externa.repeticoes} repetições
            {externa.volumeKg > 0 ? ` · volume ${Math.round(externa.volumeKg).toLocaleString('pt-BR')} kg` : ''}
          </ThemedText>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  zonaLinha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  barraFundo: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  barra: { height: 8, borderRadius: 4 },
});
