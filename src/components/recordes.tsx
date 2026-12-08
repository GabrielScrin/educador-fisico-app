import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDialogo } from '@/components/dialogo';
import { ThemedText } from '@/components/themed-text';
import { TrendChart } from '@/components/trend-chart';
import { formatarDataCurta } from '@/constants/avaliacao';
import { recordesPorExercicio, type Recorde } from '@/constants/monitoramento';
import { Radius, Spacing } from '@/constants/theme';
import { importarSeries, listarSeriesDoCliente, type SerieExecutada } from '@/db/queries';
import { useSync } from '@/hooks/use-sync';
import { useTheme } from '@/hooks/use-theme';
import { escolherArquivoDeTexto } from '@/lib/escolher-arquivo';
import { importarCsv } from '@/lib/importar-historico';

const kg = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString('pt-BR')} kg`;

// Recordes por exercício e curva de força (1RM estimado), a partir das séries registradas ou
// importadas de outro app.
export function Recordes({ clienteId }: { clienteId: number }) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const alertar = useDialogo();
  const { sincronizarAgora } = useSync();
  const [series, setSeries] = useState<SerieExecutada[]>([]);
  const [aberto, setAberto] = useState<string | null>(null);
  const [importando, setImportando] = useState(false);

  const recarregar = useCallback(() => {
    listarSeriesDoCliente(db, clienteId).then(setSeries);
  }, [db, clienteId]);
  useFocusEffect(recarregar);

  const recordes = useMemo(() => recordesPorExercicio(series), [series]);

  async function importar() {
    setImportando(true);
    try {
      const texto = await escolherArquivoDeTexto();
      if (texto === null) return;
      const lido = importarCsv(texto);
      if (!lido || lido.series.length === 0) {
        alertar('Arquivo não reconhecido', 'Use o CSV exportado pelo Hevy ou pelo Strong.');
        return;
      }
      const novas = await importarSeries(db, clienteId, lido.series);
      recarregar();
      sincronizarAgora();
      const partes = [`${novas} séries importadas do ${lido.origem}.`];
      if (novas < lido.series.length) partes.push(`${lido.series.length - novas} já estavam aqui.`);
      if (lido.ignoradas) partes.push(`${lido.ignoradas} linhas sem repetições ficaram de fora.`);
      if (lido.origem === 'Strong') partes.push('As cargas foram lidas como kg: confira se o aluno usava libras.');
      alertar('Importação concluída', partes.join(' '));
    } catch (e) {
      alertar('Não foi possível importar', e instanceof Error ? e.message : String(e));
    } finally {
      setImportando(false);
    }
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View>
        <ThemedText type="subtitle">Recordes de força</ThemedText>
        <ThemedText type="small" themeColor="textMuted">
          Sem contar aquecimento. 1RM estimado com séries de até 12 repetições.
        </ThemedText>
      </View>

      {recordes.length === 0 && (
        <ThemedText type="small" themeColor="textMuted">
          Nenhuma série com carga ainda. Registre durante a sessão ou importe o histórico.
        </ThemedText>
      )}

      {recordes.map((r) => (
        <LinhaRecorde key={r.exercicio} recorde={r} aberto={aberto === r.exercicio} onPress={() => setAberto(aberto === r.exercicio ? null : r.exercicio)} />
      ))}

      <Pressable onPress={importar} disabled={importando} style={[styles.botao, { borderColor: theme.border }]}>
        <ThemedText type="smallBold" style={{ color: theme.accent, textAlign: 'center' }}>
          {importando ? 'Importando...' : 'Importar histórico (CSV do Hevy ou Strong)'}
        </ThemedText>
      </Pressable>
    </View>
  );
}

function LinhaRecorde({ recorde, aberto, onPress }: { recorde: Recorde; aberto: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { maiorCarga, melhor1rm, curva } = recorde;
  const min = curva.length ? Math.floor(Math.min(...curva) * 0.9) : 0;
  const max = curva.length ? Math.ceil(Math.max(...curva) * 1.05) : 1;
  return (
    <Pressable onPress={onPress} style={[styles.linha, { backgroundColor: theme.backgroundSelected }]}>
      <ThemedText type="smallBold">{recorde.exercicio}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Maior carga {kg(maiorCarga.carga_kg)} × {maiorCarga.repeticoes} ({formatarDataCurta(maiorCarga.data)})
        {melhor1rm ? ` · 1RM estimado ${kg(melhor1rm.kg)} (${formatarDataCurta(melhor1rm.data)})` : ''}
      </ThemedText>
      {aberto &&
        (curva.length < 2 ? (
          <ThemedText type="small" themeColor="textMuted">
            A curva aparece com pelo menos 2 dias de treino.
          </ThemedText>
        ) : (
          <>
            <TrendChart valores={curva.slice(-30)} cor={theme.secondary} min={min} max={max} />
            <ThemedText type="small" themeColor="textMuted">
              Melhor 1RM estimado de cada dia. Último: {kg(curva[curva.length - 1])}
            </ThemedText>
          </>
        ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  linha: { borderRadius: Radius.md, padding: Spacing.two, gap: Spacing.one },
  botao: { minHeight: 48, borderRadius: Radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.two },
});
