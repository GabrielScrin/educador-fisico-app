import { useCallback, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { useDialogo } from '@/components/dialogo';
import { MaterialSymbol } from '@/components/material-symbol';
import { PerguntaAnamnese } from '@/components/pergunta-anamnese';
import { profissionalDaSessao } from '@/components/perfil-profissional';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  ID_RESUMO_PROFISSIONAL,
  pilarCompleto,
  PILARES_ANAMNESE,
  pontosDeAtencao,
  respostaPreenchida,
  textoResposta,
} from '@/constants/anamnese';
import { formatarDataCurta } from '@/constants/avaliacao';
import { Radius, Spacing } from '@/constants/theme';
import {
  buscarAnamnese,
  buscarCliente,
  salvarAnamnese,
  type Anamnese,
  type Cliente,
  type RespostasAnamnese,
} from '@/db/queries';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { exportarPdf, htmlAnamnese } from '@/lib/relatorios';

// Etapa 01 do ARCO. Primeira vez: as perguntas de cada pilar aparecem em sequência.
// Depois: resumo dos 9 pilares, cada um com "Atualizar", e o relatório em PDF.
export default function AnamneseCliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);
  const db = useSQLiteContext();
  const theme = useTheme();
  const alertar = useDialogo();
  const { session } = useAuth();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [anamnese, setAnamnese] = useState<Anamnese | null>(null);
  const [carregado, setCarregado] = useState(false);
  const [respostas, setRespostas] = useState<RespostasAnamnese>({});
  // null = modo resumo; número = índice do pilar sendo respondido; PILARES.length = resumo do profissional
  const [passo, setPasso] = useState<number | null>(null);
  // Quando o profissional abre um pilar só para atualizar, "Salvar" volta ao resumo em vez de seguir.
  const [soUmPilar, setSoUmPilar] = useState(false);
  const [gerando, setGerando] = useState(false);

  const carregar = useCallback(async () => {
    const [c, a] = await Promise.all([buscarCliente(db, clienteId), buscarAnamnese(db, clienteId)]);
    setCliente(c);
    setAnamnese(a);
    setRespostas(a?.respostas ?? {});
    if (!a) setPasso((p) => p ?? 0);
    setCarregado(true);
  }, [db, clienteId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  function responder(idPergunta: string, valor: string | string[]) {
    setRespostas((r) => ({ ...r, [idPergunta]: valor }));
  }

  async function salvarEAvancar() {
    if (passo === null) return;
    await salvarAnamnese(db, clienteId, respostas);
    const a = await buscarAnamnese(db, clienteId);
    setAnamnese(a);
    if (soUmPilar || passo >= PILARES_ANAMNESE.length) {
      setPasso(null);
      setSoUmPilar(false);
    } else {
      setPasso(passo + 1);
    }
  }

  function sairDoQuestionario() {
    if (!anamnese) {
      router.back();
      return;
    }
    setRespostas(anamnese.respostas);
    setPasso(null);
    setSoUmPilar(false);
  }

  async function gerarRelatorio() {
    if (!cliente || !anamnese || gerando) return;
    setGerando(true);
    try {
      await exportarPdf(htmlAnamnese(cliente, anamnese, profissionalDaSessao(session)), `Anamnese de ${cliente.nome}`);
    } catch (e) {
      alertar('Não foi possível gerar o relatório', e instanceof Error ? e.message : String(e));
    } finally {
      setGerando(false);
    }
  }

  if (!carregado) return <ThemedView style={styles.container} />;

  const emQuestionario = passo !== null;
  const titulo = emQuestionario
    ? passo < PILARES_ANAMNESE.length
      ? `${PILARES_ANAMNESE[passo].numero} · ${PILARES_ANAMNESE[passo].titulo}`
      : 'Resumo do profissional'
    : 'Anamnese';

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable onPress={emQuestionario ? sairDoQuestionario : () => router.back()} hitSlop={12} style={styles.headerBotao}>
            <MaterialSymbol name={emQuestionario ? 'close' : 'arrow_back'} size={22} color={theme.textSecondary} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <ThemedText type="label" themeColor="textMuted" numberOfLines={1}>
              Anamnese · {cliente?.nome ?? ''}
            </ThemedText>
            <ThemedText type="subtitle" numberOfLines={1}>
              {titulo}
            </ThemedText>
          </View>
        </View>

        {emQuestionario ? (
          <>
            {!soUmPilar ? <Progresso passo={passo} total={PILARES_ANAMNESE.length + 1} /> : null}
            <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
              {passo < PILARES_ANAMNESE.length ? (
                <>
                  <ThemedText type="small" themeColor="textSecondary">
                    {PILARES_ANAMNESE[passo].descricao}
                  </ThemedText>
                  {PILARES_ANAMNESE[passo].perguntas.map((p) => (
                    <PerguntaAnamnese key={p.id} pergunta={p} respostas={respostas} onChange={responder} />
                  ))}
                </>
              ) : (
                <>
                  <ThemedText type="small" themeColor="textSecondary">
                    Uma ou duas frases que fecham o relatório. Ex.: cliente intermediária, motivada, com sono curto como principal ponto a acompanhar.
                  </ThemedText>
                  <TextInput
                    value={typeof respostas[ID_RESUMO_PROFISSIONAL] === 'string' ? (respostas[ID_RESUMO_PROFISSIONAL] as string) : ''}
                    onChangeText={(t) => responder(ID_RESUMO_PROFISSIONAL, t)}
                    placeholder="Resumo"
                    placeholderTextColor={theme.textMuted}
                    multiline
                    style={[styles.inputResumo, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                  />
                </>
              )}
            </ScrollView>
            <View style={[styles.rodape, { borderTopColor: theme.border }]}>
              {!soUmPilar && passo > 0 ? (
                <Pressable onPress={() => setPasso(passo - 1)} style={[styles.botaoSecundario, { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText type="smallBold">Anterior</ThemedText>
                </Pressable>
              ) : null}
              <Pressable onPress={salvarEAvancar} style={[styles.botaoPrimario, { backgroundColor: theme.accent }]}>
                <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                  {soUmPilar || passo >= PILARES_ANAMNESE.length ? 'Salvar' : 'Salvar e continuar'}
                </ThemedText>
              </Pressable>
            </View>
          </>
        ) : (
          <ScrollView contentContainerStyle={styles.conteudo}>
            <ThemedText type="small" themeColor="textMuted">
              Atualizada em {formatarDataCurta(anamnese?.atualizado_em ?? null)}
            </ThemedText>

            {PILARES_ANAMNESE.map((pilar, i) => {
              const completo = pilarCompleto(respostas, pilar);
              const respondidas = pilar.perguntas.filter((p) => respostaPreenchida(respostas, p));
              return (
                <View key={pilar.numero} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                  <View style={styles.cardTopo}>
                    <ThemedText type="label" themeColor="textMuted">
                      {pilar.numero}
                    </ThemedText>
                    <ThemedText type="smallBold" style={{ flex: 1 }}>
                      {pilar.titulo}
                    </ThemedText>
                    <MaterialSymbol
                      name={completo ? 'check_circle' : respondidas.length ? 'pending' : 'radio_button_unchecked'}
                      size={18}
                      color={completo ? theme.accent : respondidas.length ? theme.warning : theme.textMuted}
                    />
                  </View>
                  {respondidas.length === 0 ? (
                    <ThemedText type="small" themeColor="textMuted">
                      Não respondido.
                    </ThemedText>
                  ) : (
                    respondidas.map((p) => (
                      <ThemedText key={p.id} type="small" themeColor="textSecondary">
                        <ThemedText type="small" themeColor="textMuted">
                          {p.texto}:{' '}
                        </ThemedText>
                        {textoResposta(respostas, p)}
                      </ThemedText>
                    ))
                  )}
                  <Pressable
                    onPress={() => {
                      setPasso(i);
                      setSoUmPilar(true);
                    }}
                    hitSlop={8}
                    style={styles.linkAtualizar}
                  >
                    <ThemedText type="small" style={{ color: theme.accent, fontSize: 14 }}>
                      Atualizar
                    </ThemedText>
                  </Pressable>
                </View>
              );
            })}

            <PontosDeAtencao respostas={respostas} />

            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.cardTopo}>
                <ThemedText type="smallBold" style={{ flex: 1 }}>
                  Resumo do profissional
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                {typeof respostas[ID_RESUMO_PROFISSIONAL] === 'string' && (respostas[ID_RESUMO_PROFISSIONAL] as string).trim()
                  ? (respostas[ID_RESUMO_PROFISSIONAL] as string)
                  : 'Sem resumo.'}
              </ThemedText>
              <Pressable
                onPress={() => {
                  setPasso(PILARES_ANAMNESE.length);
                  setSoUmPilar(true);
                }}
                hitSlop={8}
                style={styles.linkAtualizar}
              >
                <ThemedText type="small" style={{ color: theme.accent, fontSize: 14 }}>
                  Atualizar
                </ThemedText>
              </Pressable>
            </View>

            <Pressable
              onPress={gerarRelatorio}
              disabled={gerando}
              style={[styles.botaoRelatorio, { backgroundColor: theme.accent, opacity: gerando ? 0.6 : 1 }]}
            >
              <MaterialSymbol name="picture_as_pdf" size={20} color={theme.onAccent} />
              <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                {gerando ? 'Gerando...' : 'Gerar relatório da anamnese'}
              </ThemedText>
            </Pressable>
          </ScrollView>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

function Progresso({ passo, total }: { passo: number; total: number }) {
  const theme = useTheme();
  return (
    <View style={styles.progresso}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.progressoSeg, { backgroundColor: i <= passo ? theme.accent : theme.backgroundSelected }]} />
      ))}
    </View>
  );
}

function PontosDeAtencao({ respostas }: { respostas: RespostasAnamnese }) {
  const theme = useTheme();
  const pontos = pontosDeAtencao(respostas);
  if (pontos.length === 0) return null;
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.warning, borderWidth: 1 }]}>
      <View style={styles.cardTopo}>
        <MaterialSymbol name="warning" size={18} color={theme.warning} />
        <ThemedText type="smallBold" style={{ flex: 1 }}>
          Pontos de atenção
        </ThemedText>
      </View>
      {pontos.map((p) => (
        <ThemedText key={p} type="small" themeColor="textSecondary">
          • {p}
        </ThemedText>
      ))}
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
  conteudo: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 720 : undefined,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.four,
    paddingBottom: Spacing.six,
  },
  progresso: { flexDirection: 'row', gap: 3, paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  progressoSeg: { flex: 1, height: 4, borderRadius: 2 },
  rodape: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  botaoPrimario: { flex: 2, minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  botaoSecundario: { flex: 1, minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.one + 2 },
  cardTopo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginBottom: 2 },
  linkAtualizar: { alignSelf: 'flex-end', paddingTop: Spacing.one },
  inputResumo: { borderRadius: Radius.md, padding: Spacing.three, fontSize: 16, minHeight: 120, textAlignVertical: 'top' },
  botaoRelatorio: {
    flexDirection: 'row',
    gap: Spacing.two,
    minHeight: 52,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
