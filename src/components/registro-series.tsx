import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { useDialogo } from '@/components/dialogo';
import { FiguraExercicio, ModalExercicio, temFigura } from '@/components/figura-exercicio';
import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { cargaExternaExecutada, numero } from '@/constants/monitoramento';
import { Radius, Spacing } from '@/constants/theme';
import {
  excluirSerie,
  listarSeriesDaSessao,
  listarTreinosPorPeriodo,
  registrarSerie,
  ultimaCargaDoExercicio,
  type Cliente,
  type Sessao,
  type SerieExecutada,
  type TipoSerie,
} from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';

function dataLocal(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatar(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
}

const TIPOS: { id: TipoSerie | null; rotulo: string }[] = [
  { id: null, rotulo: 'Normal' },
  { id: 'aquecimento', rotulo: 'Aquecimento' },
  { id: 'drop', rotulo: 'Drop' },
  { id: 'falha', rotulo: 'Até a falha' },
];

function sufixoTipo(tipo: TipoSerie | null): string {
  return tipo ? ` · ${TIPOS.find((t) => t.id === tipo)?.rotulo}` : '';
}

type Prescrito = { nome: string; resumo: string; repeticoes: number | null; carga: number | null };

// Carga externa executada (etapa 06 do ARCO): o profissional marca cada série feita — repetições e
// carga reais — por cima do que foi prescrito para o dia. O volume vai para o resumo da sessão.
export function RegistroSeries({ cliente, sessao }: { cliente: Cliente | null; sessao: Sessao | null }) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const alertar = useDialogo();
  const [prescritos, setPrescritos] = useState<Prescrito[]>([]);
  const [series, setSeries] = useState<SerieExecutada[]>([]);
  const [aberto, setAberto] = useState<{ nome: string; livre: boolean } | null>(null);
  const [nome, setNome] = useState('');
  const [reps, setReps] = useState('');
  const [carga, setCarga] = useState('');
  const [tipo, setTipo] = useState<TipoSerie | null>(null);
  const [figura, setFigura] = useState<string | null>(null);
  const data = sessao ? dataLocal(sessao.iniciada_em) : null;

  const recarregar = useCallback(async () => {
    if (!sessao) return;
    setSeries(await listarSeriesDaSessao(db, sessao.uuid));
  }, [db, sessao]);

  useEffect(() => {
    (async () => {
      await recarregar();
      if (!cliente || !data) return;
      const treinos = await listarTreinosPorPeriodo(db, cliente.id, data, data);
      const exercicios = treinos.filter((t) => t.tipo === 'forca').flatMap((t) => t.dados.exercicios ?? []);
      setPrescritos(
        exercicios
          .filter((e) => e.nome.trim())
          .map((e) => ({
            nome: e.nome.trim(),
            resumo: [e.series && e.repeticoes ? `${e.series} × ${e.repeticoes}` : '', e.carga].filter(Boolean).join(' · '),
            repeticoes: /s|min/i.test(e.repeticoes) ? null : numero(e.repeticoes),
            carga: numero(e.carga),
          })),
      );
    })();
  }, [db, cliente, data, recarregar]);

  // Prescritos primeiro, na ordem do treino; depois os exercícios extras que só aparecem nas séries.
  const exercicios = useMemo(() => {
    const lista: Prescrito[] = [...prescritos];
    for (const s of series) {
      if (!lista.some((p) => p.nome.toLowerCase() === s.exercicio.toLowerCase())) {
        lista.push({ nome: s.exercicio, resumo: 'Fora da prescrição', repeticoes: null, carga: null });
      }
    }
    return lista;
  }, [prescritos, series]);

  const total = useMemo(() => cargaExternaExecutada(series), [series]);

  async function abrir(p: Prescrito | null) {
    if (!cliente) return;
    const feitas = p ? series.filter((s) => s.exercicio.toLowerCase() === p.nome.toLowerCase()) : [];
    const ultimaDaSessao = feitas.length > 0 ? feitas[feitas.length - 1] : null;
    const historica = p ? await ultimaCargaDoExercicio(db, cliente.id, p.nome) : null;
    const cargaSugerida = ultimaDaSessao?.carga_kg ?? p?.carga ?? historica;
    const repsSugeridas = ultimaDaSessao?.repeticoes ?? p?.repeticoes ?? null;
    setTipo(null);
    setNome(p?.nome ?? '');
    setReps(repsSugeridas !== null ? formatar(repsSugeridas) : '');
    setCarga(cargaSugerida !== null && cargaSugerida !== undefined ? formatar(cargaSugerida) : '');
    setAberto({ nome: p?.nome ?? '', livre: !p });
  }

  async function salvar() {
    if (!cliente || !sessao || !data) return;
    const exercicio = nome.trim();
    const r = numero(reps);
    const c = carga.trim() ? numero(carga) : 0;
    if (!exercicio || r === null || r <= 0 || c === null || c < 0) {
      alertar('Dados incompletos', 'Informe o exercício, as repetições feitas e a carga em kg (0 se foi peso do corpo).');
      return;
    }
    await registrarSerie(db, { cliente_id: cliente.id, sessao_uuid: sessao.uuid, data, exercicio, repeticoes: r, carga_kg: c, tipo });
    setAberto(null);
    recarregar();
  }

  function removerSerie(s: SerieExecutada) {
    alertar('Excluir série', `${s.exercicio}: ${formatar(s.repeticoes)} × ${formatar(s.carga_kg)} kg.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await excluirSerie(db, s.id);
          recarregar();
        },
      },
    ]);
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.linha}>
        <MaterialSymbol name="fitness_center" size={18} color={theme.secondary} />
        <ThemedText type="smallBold" style={{ flex: 1 }}>
          Carga executada
        </ThemedText>
        {series.length > 0 && (
          <ThemedText type="label" themeColor="textSecondary">
            {total.series} {total.series === 1 ? 'série' : 'séries'}
            {series.length > total.series ? ` + ${series.length - total.series} aquec.` : ''}
            {total.volumeKg > 0 ? ` · ${Math.round(total.volumeKg).toLocaleString('pt-BR')} kg` : ''}
          </ThemedText>
        )}
      </View>

      {exercicios.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          Sem treino de força prescrito para hoje. Registre as séries pelo botão abaixo.
        </ThemedText>
      )}

      {exercicios.map((p) => {
        const feitas = series.filter((s) => s.exercicio.toLowerCase() === p.nome.toLowerCase());
        return (
          <View key={p.nome} style={[styles.exercicio, { backgroundColor: theme.backgroundSelected }]}>
            <View style={styles.linha}>
              {temFigura(p.nome) && (
                <Pressable onPress={() => setFigura(p.nome)} accessibilityRole="button" accessibilityLabel={`Ver como fazer ${p.nome}`}>
                  <FiguraExercicio nome={p.nome} tamanho={48} />
                </Pressable>
              )}
              <View style={{ flex: 1 }}>
                <ThemedText type="smallBold">{p.nome}</ThemedText>
                {p.resumo ? (
                  <ThemedText type="small" themeColor="textMuted">
                    {p.resumo}
                  </ThemedText>
                ) : null}
              </View>
              <Pressable onPress={() => abrir(p)} style={[styles.botaoSerie, { backgroundColor: theme.accent }]}>
                <MaterialSymbol name="add" size={16} color={theme.onAccent} />
                <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                  Série
                </ThemedText>
              </Pressable>
            </View>
            {feitas.length > 0 && (
              <View style={styles.chips}>
                {feitas.map((s) => (
                  <Pressable key={s.id} onPress={() => removerSerie(s)} style={[styles.chip, { borderColor: theme.border }]}>
                    <ThemedText type="small">
                      {s.numero}ª · {formatar(s.repeticoes)} × {formatar(s.carga_kg)} kg{sufixoTipo(s.tipo)}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        );
      })}

      <Pressable onPress={() => abrir(null)} style={styles.linha}>
        <MaterialSymbol name="add_circle_outline" size={16} color={theme.accent} />
        <ThemedText type="small" style={{ color: theme.accent }}>
          Outro exercício
        </ThemedText>
      </Pressable>

      <ModalExercicio nome={figura} onFechar={() => setFigura(null)} />

      <Modal visible={aberto !== null} animationType="fade" transparent onRequestClose={() => setAberto(null)}>
        <View style={styles.modalFundo}>
          <ThemedView style={[styles.modalCaixa, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="subtitle">{aberto?.livre ? 'Série de outro exercício' : aberto?.nome}</ThemedText>
            {aberto?.livre && (
              <TextInput
                value={nome}
                onChangeText={setNome}
                placeholder="Nome do exercício"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { backgroundColor: theme.backgroundSelected, color: theme.text }]}
              />
            )}
            <View style={styles.linha}>
              <View style={{ flex: 1, gap: 4 }}>
                <ThemedText type="label" themeColor="textMuted">
                  Repetições feitas
                </ThemedText>
                <TextInput
                  value={reps}
                  onChangeText={setReps}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.input, styles.inputNumero, { backgroundColor: theme.backgroundSelected, color: theme.text }]}
                />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <ThemedText type="label" themeColor="textMuted">
                  Carga (kg)
                </ThemedText>
                <TextInput
                  value={carga}
                  onChangeText={setCarga}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.input, styles.inputNumero, { backgroundColor: theme.backgroundSelected, color: theme.text }]}
                />
              </View>
            </View>
            <View style={styles.chips}>
              {TIPOS.map((t) => (
                <Pressable
                  key={t.rotulo}
                  onPress={() => setTipo(t.id)}
                  style={[styles.chip, { borderColor: tipo === t.id ? theme.accent : theme.border }]}
                >
                  <ThemedText type="small" style={{ color: tipo === t.id ? theme.accent : theme.textSecondary }}>
                    {t.rotulo}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
            <View style={styles.modalBotoes}>
              <Pressable onPress={() => setAberto(null)} style={styles.modalBotaoCancelar}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  Cancelar
                </ThemedText>
              </Pressable>
              <Pressable onPress={salvar} style={[styles.modalBotaoSalvar, { backgroundColor: theme.accent }]}>
                <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                  Salvar série
                </ThemedText>
              </Pressable>
            </View>
          </ThemedView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  exercicio: { borderRadius: Radius.md, padding: Spacing.two, gap: Spacing.two },
  botaoSerie: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.two, height: 34, borderRadius: Radius.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
  chip: { borderWidth: 1, borderRadius: Radius.sm, paddingHorizontal: Spacing.two, paddingVertical: 4 },
  modalFundo: { flex: 1, backgroundColor: 'rgba(11,15,18,0.75)', justifyContent: 'center', padding: Spacing.four },
  modalCaixa: { borderRadius: Radius.lg, padding: Spacing.four, gap: Spacing.three },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
  inputNumero: { fontSize: 26, textAlign: 'center' },
  modalBotoes: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.three },
  modalBotaoCancelar: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  modalBotaoSalvar: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.four, borderRadius: Radius.md },
});
