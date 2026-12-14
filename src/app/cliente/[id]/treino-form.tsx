import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { CabecalhoTela } from '@/components/cabecalho-tela';
import { useDialogo } from '@/components/dialogo';
import { FiguraExercicio, temFigura } from '@/components/figura-exercicio';
import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { formatarDataCurta, hojeIso, lerDataBr } from '@/constants/avaliacao';
import { Radius, Spacing } from '@/constants/theme';
import {
  AGRUPAMENTOS,
  BLOCO_VAZIO,
  EXERCICIO_VAZIO,
  MODALIDADES_AEROBIO,
  ROTULO_TIPO,
  sugerirExercicios,
  ZONAS,
  type BlocoAerobio,
  type ExercicioForca,
  type TipoTreino,
} from '@/constants/treino';
import { buscarCliente, buscarTreino, excluirTreino, salvarTreino, type Cliente } from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';

function mascaraData(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

// Prescrição de um dia (etapa 04). Novo: params.data + params.tipo. Edição: params.treino = id.
export default function FormularioTreino() {
  const params = useLocalSearchParams<{ id: string; data?: string; tipo?: string; treino?: string }>();
  const clienteId = Number(params.id);
  const treinoId = params.treino ? Number(params.treino) : null;
  const db = useSQLiteContext();
  const theme = useTheme();
  const alertar = useDialogo();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [tipo, setTipo] = useState<TipoTreino>(params.tipo === 'aerobio' ? 'aerobio' : 'forca');
  const [data, setData] = useState(formatarDataCurta(params.data ?? hojeIso()));
  const [titulo, setTitulo] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [exercicios, setExercicios] = useState<ExercicioForca[]>([{ ...EXERCICIO_VAZIO }]);
  const [modalidade, setModalidade] = useState<string>('Corrida');
  const [volumeTipo, setVolumeTipo] = useState<'tempo' | 'km'>('tempo');
  const [blocos, setBlocos] = useState<BlocoAerobio[]>([{ ...BLOCO_VAZIO }]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    (async () => {
      setCliente(await buscarCliente(db, clienteId));
      if (!treinoId) return;
      const t = await buscarTreino(db, treinoId);
      if (!t) return;
      setTipo(t.tipo);
      setData(formatarDataCurta(t.data));
      setTitulo(t.titulo ?? '');
      setObservacoes(t.observacoes ?? '');
      if (t.tipo === 'forca') {
        setExercicios(t.dados.exercicios?.length ? t.dados.exercicios.map((e) => ({ ...EXERCICIO_VAZIO, ...e })) : [{ ...EXERCICIO_VAZIO }]);
      } else {
        setModalidade(t.dados.modalidade || 'Corrida');
        setVolumeTipo(t.dados.volumeTipo ?? 'tempo');
        setBlocos(t.dados.blocos?.length ? t.dados.blocos.map((b) => ({ ...BLOCO_VAZIO, ...b })) : [{ ...BLOCO_VAZIO }]);
      }
    })();
  }, [db, clienteId, treinoId]);

  function mudarExercicio(i: number, campo: keyof ExercicioForca, valor: string) {
    setExercicios((l) => l.map((e, j) => (j === i ? { ...e, [campo]: valor } : e)));
  }
  function mudarBloco(i: number, campo: keyof BlocoAerobio, valor: string) {
    setBlocos((l) => l.map((b, j) => (j === i ? { ...b, [campo]: valor } : b)));
  }

  async function salvar() {
    if (salvando) return;
    const iso = lerDataBr(data);
    if (!iso) {
      setErro('Data inválida. Use DD/MM/AAAA.');
      return;
    }
    const dados =
      tipo === 'forca'
        ? { exercicios: exercicios.filter((e) => e.nome.trim()) }
        : { modalidade, volumeTipo, blocos: blocos.filter((b) => b.volume.trim() || b.fc.trim() || b.obs.trim()) };
    if (tipo === 'forca' && dados.exercicios?.length === 0) {
      setErro('Adicione ao menos um exercício.');
      return;
    }
    setSalvando(true);
    await salvarTreino(db, { id: treinoId ?? undefined, cliente_id: clienteId, data: iso, tipo, titulo, dados, observacoes });
    router.back();
  }

  function excluir() {
    if (!treinoId) return;
    alertar('Excluir este treino?', 'A prescrição deste dia será apagada.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await excluirTreino(db, treinoId);
          router.back();
        },
      },
    ]);
  }

  const input = [styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }];
  const cor = tipo === 'forca' ? theme.accent : theme.secondary;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <CabecalhoTela
          cima={`${treinoId ? 'Editar treino' : 'Novo treino'} · ${cliente?.nome ?? ''}`}
          titulo={`Treino de ${ROTULO_TIPO[tipo].toLowerCase()}`}
          icone="close"
        />
        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          {erro && (
            <View style={styles.avisoErro}>
              <ThemedText type="small" style={{ color: theme.danger }}>
                {erro}
              </ThemedText>
            </View>
          )}

          <View style={styles.linha}>
            <Campo rotulo="Data" style={{ flex: 1 }}>
              <TextInput value={data} onChangeText={(t) => setData(mascaraData(t))} placeholder="DD/MM/AAAA" placeholderTextColor={theme.textMuted} keyboardType="number-pad" style={input} />
            </Campo>
            {!treinoId && (
              <Campo rotulo="Tipo" style={{ flex: 1 }}>
                <View style={styles.linha}>
                  {(['forca', 'aerobio'] as const).map((t) => (
                    <Pressable key={t} onPress={() => setTipo(t)} style={[styles.chip, { backgroundColor: tipo === t ? cor : theme.backgroundElement, flex: 1 }]}>
                      <ThemedText type="smallBold" style={{ color: tipo === t ? theme.onAccent : theme.text }}>
                        {ROTULO_TIPO[t]}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </Campo>
            )}
          </View>

          <Campo rotulo="Título (opcional)">
            <TextInput value={titulo} onChangeText={setTitulo} placeholder={tipo === 'forca' ? 'Ex.: Treino A — membros inferiores' : 'Ex.: Rodagem leve'} placeholderTextColor={theme.textMuted} style={input} />
          </Campo>

          {tipo === 'forca' ? (
            <>
              {exercicios.map((e, i) => (
                <View key={i} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                  <View style={styles.cardTopo}>
                    <ThemedText type="label" themeColor="textMuted" style={{ flex: 1 }}>
                      EXERCÍCIO {i + 1}
                    </ThemedText>
                    {exercicios.length > 1 && (
                      <Pressable onPress={() => setExercicios((l) => l.filter((_, j) => j !== i))} hitSlop={10}>
                        <MaterialSymbol name="delete" size={20} color={theme.textMuted} />
                      </Pressable>
                    )}
                  </View>
                  <TextInput value={e.nome} onChangeText={(t) => mudarExercicio(i, 'nome', t)} placeholder="Nome do exercício" placeholderTextColor={theme.textMuted} style={[input, { backgroundColor: theme.backgroundSelected }]} />
                  <View style={styles.chips}>
                    {sugerirExercicios(e.nome).map((n) => (
                      <Pressable key={n} onPress={() => mudarExercicio(i, 'nome', n)} style={[styles.chipPeq, { backgroundColor: theme.backgroundSelected }]}>
                        <ThemedText type="small">{n}</ThemedText>
                      </Pressable>
                    ))}
                  </View>
                  {temFigura(e.nome) && (
                    <View style={{ alignItems: 'center' }}>
                      <FiguraExercicio key={e.nome} nome={e.nome} tamanho={160} animar />
                    </View>
                  )}
                  <View style={styles.chips}>
                    {AGRUPAMENTOS.map((a) => (
                      <Pressable key={a} onPress={() => mudarExercicio(i, 'agrupamento', a)} style={[styles.chipPeq, { backgroundColor: e.agrupamento === a ? cor : theme.backgroundSelected }]}>
                        <ThemedText type="small" style={{ color: e.agrupamento === a ? theme.onAccent : theme.text }}>
                          {a}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.linha}>
                    <Mini rotulo="Séries" valor={e.series} onChange={(t) => mudarExercicio(i, 'series', t)} teclado="number-pad" />
                    <Mini rotulo="Reps ou tempo" valor={e.repeticoes} onChange={(t) => mudarExercicio(i, 'repeticoes', t)} placeholder="10 ou 30s" />
                    <Mini rotulo="Carga" valor={e.carga} onChange={(t) => mudarExercicio(i, 'carga', t)} placeholder="40 kg" />
                  </View>
                  <View style={styles.linha}>
                    <Mini rotulo="Intensidade" valor={e.intensidade} onChange={(t) => mudarExercicio(i, 'intensidade', t)} placeholder="75% 1RM" />
                    <Mini rotulo="Cadência" valor={e.cadencia} onChange={(t) => mudarExercicio(i, 'cadencia', t)} placeholder="3-1-1-0" />
                    <Mini rotulo="Intervalo" valor={e.intervalo} onChange={(t) => mudarExercicio(i, 'intervalo', t)} placeholder="90s" />
                  </View>
                  <View style={styles.linha}>
                    <Mini rotulo="Percepção (OMNI/RIR/NPS)" valor={e.percepcao} onChange={(t) => mudarExercicio(i, 'percepcao', t)} placeholder="RIR 2" />
                    <Mini rotulo="Vídeo (link)" valor={e.video} onChange={(t) => mudarExercicio(i, 'video', t)} placeholder="https://" teclado="url" />
                  </View>
                  <Mini rotulo="Ajustes e observações" valor={e.obs} onChange={(t) => mudarExercicio(i, 'obs', t)} />
                </View>
              ))}
              <Pressable onPress={() => setExercicios((l) => [...l, { ...EXERCICIO_VAZIO }])} style={[styles.adicionar, { borderColor: theme.border }]}>
                <MaterialSymbol name="add" size={20} color={theme.accent} />
                <ThemedText type="smallBold" style={{ color: theme.accent }}>
                  Adicionar exercício
                </ThemedText>
              </Pressable>
            </>
          ) : (
            <>
              <Campo rotulo="Modalidade">
                <View style={styles.chips}>
                  {MODALIDADES_AEROBIO.map((m) => (
                    <Pressable key={m} onPress={() => setModalidade(m)} style={[styles.chipPeq, { backgroundColor: modalidade === m ? cor : theme.backgroundElement }]}>
                      <ThemedText type="small" style={{ color: modalidade === m ? theme.onAccent : theme.text }}>
                        {m}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </Campo>
              <Campo rotulo="Volume dos blocos">
                <View style={styles.linha}>
                  {(['tempo', 'km'] as const).map((v) => (
                    <Pressable key={v} onPress={() => setVolumeTipo(v)} style={[styles.chip, { backgroundColor: volumeTipo === v ? cor : theme.backgroundElement, flex: 1 }]}>
                      <ThemedText type="smallBold" style={{ color: volumeTipo === v ? theme.onAccent : theme.text }}>
                        {v === 'tempo' ? 'Tempo (min)' : 'Distância (km)'}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </Campo>
              {blocos.map((b, i) => (
                <View key={i} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                  <View style={styles.cardTopo}>
                    <ThemedText type="label" themeColor="textMuted" style={{ flex: 1 }}>
                      BLOCO {i + 1}
                    </ThemedText>
                    {blocos.length > 1 && (
                      <Pressable onPress={() => setBlocos((l) => l.filter((_, j) => j !== i))} hitSlop={10}>
                        <MaterialSymbol name="delete" size={20} color={theme.textMuted} />
                      </Pressable>
                    )}
                  </View>
                  <View style={styles.chips}>
                    {ZONAS.map((z) => (
                      <Pressable key={z} onPress={() => mudarBloco(i, 'zona', z)} style={[styles.chipPeq, { backgroundColor: b.zona === z ? cor : theme.backgroundSelected }]}>
                        <ThemedText type="small" style={{ color: b.zona === z ? theme.onAccent : theme.text }}>
                          {z}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.linha}>
                    <Mini rotulo={volumeTipo === 'tempo' ? 'Minutos' : 'Km'} valor={b.volume} onChange={(t) => mudarBloco(i, 'volume', t)} teclado="decimal-pad" />
                    <Mini rotulo="FC alvo (bpm)" valor={b.fc} onChange={(t) => mudarBloco(i, 'fc', t)} placeholder="130–145" />
                  </View>
                  <Mini rotulo="Observações" valor={b.obs} onChange={(t) => mudarBloco(i, 'obs', t)} />
                </View>
              ))}
              <Pressable onPress={() => setBlocos((l) => [...l, { ...BLOCO_VAZIO }])} style={[styles.adicionar, { borderColor: theme.border }]}>
                <MaterialSymbol name="add" size={20} color={theme.secondary} />
                <ThemedText type="smallBold" style={{ color: theme.secondary }}>
                  Adicionar bloco
                </ThemedText>
              </Pressable>
            </>
          )}

          <Campo rotulo="Observações da sessão">
            <TextInput value={observacoes} onChangeText={setObservacoes} multiline placeholder="Ajustes, cuidados, foco do dia..." placeholderTextColor={theme.textMuted} style={[input, { minHeight: 90, textAlignVertical: 'top' }]} />
          </Campo>

          <Pressable onPress={salvar} disabled={salvando} style={[styles.salvar, { backgroundColor: cor, opacity: salvando ? 0.6 : 1 }]}>
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              Salvar treino
            </ThemedText>
          </Pressable>
          {treinoId ? (
            <Pressable onPress={excluir} style={styles.excluir}>
              <ThemedText type="small" style={{ color: theme.danger }}>
                Excluir treino
              </ThemedText>
            </Pressable>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function Campo({ rotulo, children, style }: { rotulo: string; children: React.ReactNode; style?: object }) {
  return (
    <View style={[{ gap: Spacing.one }, style]}>
      <ThemedText type="label" themeColor="textMuted">
        {rotulo}
      </ThemedText>
      {children}
    </View>
  );
}

function Mini({
  rotulo,
  valor,
  onChange,
  placeholder,
  teclado,
}: {
  rotulo: string;
  valor: string;
  onChange: (t: string) => void;
  placeholder?: string;
  teclado?: 'number-pad' | 'decimal-pad' | 'url';
}) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <ThemedText type="label" themeColor="textMuted" numberOfLines={1}>
        {rotulo}
      </ThemedText>
      <TextInput
        value={valor}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={theme.textMuted}
        keyboardType={teclado}
        autoCapitalize={teclado === 'url' ? 'none' : undefined}
        style={[styles.input, { backgroundColor: theme.backgroundSelected, color: theme.text, paddingVertical: Spacing.two }]}
      />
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
  avisoErro: { borderRadius: Radius.md, padding: Spacing.two, backgroundColor: 'rgba(239, 68, 68, 0.12)' },
  linha: { flexDirection: 'row', gap: Spacing.two },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, fontSize: 16 },
  chip: { minHeight: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chipPeq: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Radius.md },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  cardTopo: { flexDirection: 'row', alignItems: 'center' },
  adicionar: { minHeight: 48, borderRadius: Radius.lg, borderWidth: 1, borderStyle: 'dashed', flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  salvar: { minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  excluir: { alignItems: 'center', paddingVertical: Spacing.two },
});
