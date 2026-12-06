import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { CabecalhoTela } from '@/components/cabecalho-tela';
import { lerNumero } from '@/components/campos-cliente';
import { useDialogo } from '@/components/dialogo';
import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { formatarDataCurta, hojeIso } from '@/constants/avaliacao';
import {
  indiceBemEstar,
  intensidadePorIndice,
  intensidadePorReferencia,
  ITENS_BEM_ESTAR,
  MINIMO_PARA_COMPARAR,
  MODALIDADES,
  referenciaIndividual,
  ROTULO_INTENSIDADE,
  type IntensidadeDoDia,
  type ModalidadeProntidao,
} from '@/constants/prontidao';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { buscarCliente, excluirProntidao, listarProntidoes, registrarProntidao, type Cliente, type Prontidao } from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';

const COR_INTENSIDADE: Record<IntensidadeDoDia, ThemeColor> = { alta: 'accent', ajustar: 'warning', reduzir: 'danger' };

// Etapa 05 do ARCO: como o organismo chega ao treino de hoje. Params: id do cliente e data (AAAA-MM-DD).
export default function ProntidaoCliente() {
  const params = useLocalSearchParams<{ id: string; data?: string }>();
  const clienteId = Number(params.id);
  const data = params.data ?? hojeIso();
  const db = useSQLiteContext();
  const theme = useTheme();
  const alertar = useDialogo();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [modalidade, setModalidade] = useState<ModalidadeProntidao>('bem_estar');
  const [historico, setHistorico] = useState<Prontidao[]>([]);
  const [pontos, setPontos] = useState<Record<string, number>>({});
  const [texto, setTexto] = useState('');

  const carregar = useCallback(async () => {
    const [c, h] = await Promise.all([buscarCliente(db, clienteId), listarProntidoes(db, clienteId)]);
    setCliente(c);
    setHistorico(h);
  }, [db, clienteId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const daModalidade = useMemo(() => historico.filter((h) => h.tipo === modalidade), [historico, modalidade]);
  // Referência individual: todas as medidas ANTERIORES à data (o dia em questão não entra na própria média).
  const referencia = useMemo(
    () => (modalidade === 'bem_estar' ? null : referenciaIndividual(daModalidade.filter((h) => h.data < data).map((h) => h.valor))),
    [daModalidade, modalidade, data],
  );

  const indice = indiceBemEstar(pontos);
  const valorNumerico = lerNumero(texto);
  const resultado = useMemo(() => {
    if (modalidade === 'bem_estar') return indice === null ? null : { intensidade: intensidadePorIndice(indice), detalhe: `${indice}%` };
    if (valorNumerico === null || !referencia) return null;
    const { z, intensidade } = intensidadePorReferencia(valorNumerico, referencia);
    return { intensidade, detalhe: `${z >= 0 ? '+' : ''}${z.toFixed(1).replace('.', ',')} DP` };
  }, [modalidade, indice, valorNumerico, referencia]);

  const meta = MODALIDADES.find((m) => m.id === modalidade)!;
  const podeSalvar = modalidade === 'bem_estar' ? indice !== null : valorNumerico !== null && valorNumerico > 0;

  async function salvar() {
    if (!podeSalvar) return;
    if (modalidade === 'bem_estar') {
      await registrarProntidao(db, { cliente_id: clienteId, data, tipo: 'bem_estar', valor: indice as number, dados: pontos });
      setPontos({});
    } else {
      await registrarProntidao(db, { cliente_id: clienteId, data, tipo: modalidade, valor: valorNumerico as number });
      setTexto('');
    }
    carregar();
  }

  function excluir(p: Prontidao) {
    alertar('Excluir esta medida?', undefined, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await excluirProntidao(db, p.id);
          carregar();
        },
      },
    ]);
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <CabecalhoTela cima={`Prontidão · ${cliente?.nome ?? ''}`} titulo={formatarDataCurta(data)} />
        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          <View style={styles.linha}>
            {MODALIDADES.map((m) => (
              <Pressable key={m.id} onPress={() => setModalidade(m.id)} style={[styles.aba, { backgroundColor: modalidade === m.id ? theme.accent : theme.backgroundElement }]}>
                <ThemedText type="smallBold" style={{ color: modalidade === m.id ? theme.onAccent : theme.text, textAlign: 'center' }}>
                  {m.id === 'bem_estar' ? 'Bem-estar' : m.id === 'cmj' ? 'Salto (CMJ)' : 'VFC'}
                </ThemedText>
              </Pressable>
            ))}
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {meta.descricao}.
          </ThemedText>

          {modalidade === 'bem_estar' ? (
            ITENS_BEM_ESTAR.map((item) => (
              <View key={item.id} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="smallBold">{item.titulo}</ThemedText>
                <View style={styles.chips}>
                  {item.opcoes.map((rotulo, k) => {
                    const pts = 5 - k;
                    const ativo = pontos[item.id] === pts;
                    return (
                      <Pressable key={pts} onPress={() => setPontos((p) => ({ ...p, [item.id]: pts }))} style={[styles.chip, { backgroundColor: ativo ? theme.accent : theme.backgroundSelected }]}>
                        <ThemedText type="small" style={{ color: ativo ? theme.onAccent : theme.text }}>
                          {pts} · {rotulo}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))
          ) : (
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="label" themeColor="textMuted">
                {modalidade === 'cmj' ? 'ALTURA DO SALTO (CM)' : 'lnRMSSD DE REPOUSO'}
              </ThemedText>
              <TextInput
                value={texto}
                onChangeText={setTexto}
                keyboardType="decimal-pad"
                placeholder={modalidade === 'cmj' ? 'Ex.: 51,5' : 'Ex.: 4,6'}
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { backgroundColor: theme.backgroundSelected, color: theme.text }]}
              />
              {referencia ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Média do cliente {referencia.media.toFixed(1).replace('.', ',')} {meta.unidade} · DP {referencia.dp.toFixed(1).replace('.', ',')} · CV {Math.round(referencia.cv)}% ({referencia.n} medidas)
                </ThemedText>
              ) : (
                <ThemedText type="small" themeColor="textMuted">
                  Para comparar com o próprio cliente são precisas {MINIMO_PARA_COMPARAR} medidas anteriores (há {daModalidade.filter((h) => h.data < data).length}). Registre e a comparação aparece nas próximas.
                </ThemedText>
              )}
            </View>
          )}

          {resultado && (
            <View style={[styles.resultado, { borderColor: theme[COR_INTENSIDADE[resultado.intensidade]] }]}>
              <MaterialSymbol name="bolt" size={22} color={theme[COR_INTENSIDADE[resultado.intensidade]]} />
              <View style={{ flex: 1 }}>
                <ThemedText type="smallBold">{ROTULO_INTENSIDADE[resultado.intensidade]}</ThemedText>
                <ThemedText type="small" themeColor="textMuted">
                  {resultado.detalhe}
                </ThemedText>
              </View>
            </View>
          )}

          <Pressable onPress={salvar} disabled={!podeSalvar} style={[styles.salvar, { backgroundColor: theme.accent, opacity: podeSalvar ? 1 : 0.4 }]}>
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              Registrar em {formatarDataCurta(data)}
            </ThemedText>
          </Pressable>

          <ThemedText type="subtitle">Histórico</ThemedText>
          {daModalidade.length === 0 ? (
            <ThemedText type="small" themeColor="textMuted">
              Nenhuma medida ainda.
            </ThemedText>
          ) : (
            daModalidade.slice(0, 20).map((h) => {
              const intensidade = modalidade === 'bem_estar' ? intensidadePorIndice(h.valor) : null;
              return (
                <View key={h.id} style={[styles.itemHistorico, { backgroundColor: theme.backgroundElement }]}>
                  {intensidade && <View style={[styles.ponto, { backgroundColor: theme[COR_INTENSIDADE[intensidade]] }]} />}
                  <ThemedText type="small" themeColor="textMuted" style={{ width: 90 }}>
                    {formatarDataCurta(h.data)}
                  </ThemedText>
                  <ThemedText type="smallBold" style={{ flex: 1 }}>
                    {String(h.valor).replace('.', ',')} {meta.unidade}
                  </ThemedText>
                  <Pressable onPress={() => excluir(h)} hitSlop={10}>
                    <MaterialSymbol name="delete" size={18} color={theme.textMuted} />
                  </Pressable>
                </View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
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
  linha: { flexDirection: 'row', gap: Spacing.two },
  aba: { flex: 1, minHeight: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Radius.md },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, fontSize: 18 },
  resultado: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.three },
  salvar: { minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  itemHistorico: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderRadius: Radius.md, padding: Spacing.three },
  ponto: { width: 10, height: 10, borderRadius: 5 },
});
