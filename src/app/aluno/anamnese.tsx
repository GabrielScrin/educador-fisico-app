import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDialogo } from '@/components/dialogo';
import { PerguntaAnamnese } from '@/components/pergunta-anamnese';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PILARES_ANAMNESE, pilarCompleto, type PilarAnamnese } from '@/constants/anamnese';
import { Radius, Spacing } from '@/constants/theme';
import type { RespostasAnamnese } from '@/db/queries';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

// Perguntas que só o profissional preenche (a função do banco também as ignora se vierem do aluno).
const SO_PROFISSIONAL = new Set(['nivel_classificacao']);
const PILARES: PilarAnamnese[] = PILARES_ANAMNESE.map((p) => ({
  ...p,
  perguntas: p.perguntas.filter((q) => !SO_PROFISSIONAL.has(q.id)),
}));

// Tela do aluno: responde a própria anamnese, pilar a pilar. Não usa o SQLite — grava direto
// no Supabase (função salvar_minha_anamnese), e o app do profissional recebe no próximo sync.
export default function AnamneseAluno() {
  const theme = useTheme();
  const alertar = useDialogo();
  const { aluno } = useAuth();
  const [respostas, setRespostas] = useState<RespostasAnamnese>({});
  const [carregado, setCarregado] = useState(false);
  const [passo, setPasso] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [concluido, setConcluido] = useState(false);

  useEffect(() => {
    supabase.rpc('minha_anamnese').then(({ data, error }) => {
      if (error) alertar('Não foi possível carregar', error.message);
      const linha = Array.isArray(data) ? data[0] : data;
      if (linha?.respostas) setRespostas(linha.respostas as RespostasAnamnese);
      setCarregado(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const responder = useCallback((id: string, valor: string | string[]) => {
    setRespostas((r) => ({ ...r, [id]: valor }));
  }, []);

  async function salvar(proximo: number) {
    if (salvando) return;
    setSalvando(true);
    const { error } = await supabase.rpc('salvar_minha_anamnese', { p_respostas: respostas });
    setSalvando(false);
    if (error) {
      alertar('Não foi possível salvar', error.message);
      return;
    }
    if (proximo >= PILARES.length) setConcluido(true);
    else setPasso(proximo);
  }

  function sair() {
    router.back();
  }

  if (!carregado) return <ThemedView style={styles.container} />;

  if (concluido) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={[styles.safeArea, styles.centro]}>
          <ThemedText type="title">Tudo certo!</ThemedText>
          <ThemedText type="default" themeColor="textMuted" style={{ textAlign: 'center' }}>
            Suas respostas foram enviadas ao seu profissional. Você pode atualizá-las quando quiser.
          </ThemedText>
          <Pressable
            onPress={() => {
              setPasso(0);
              setConcluido(false);
            }}
            style={[styles.botao, { backgroundColor: theme.backgroundElement }]}
          >
            <ThemedText type="smallBold">Revisar respostas</ThemedText>
          </Pressable>
          <Pressable onPress={sair} style={styles.botao}>
            <ThemedText type="small" themeColor="textMuted">
              Voltar ao início
            </ThemedText>
          </Pressable>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const pilar = PILARES[passo];
  const ultimo = passo === PILARES.length - 1;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <View style={{ flex: 1 }}>
            <ThemedText type="label" themeColor="textMuted" numberOfLines={1}>
              Anamnese{aluno ? ` · ${aluno.nome}` : ''}
            </ThemedText>
            <ThemedText type="subtitle" numberOfLines={1}>
              {pilar.numero} · {pilar.titulo}
            </ThemedText>
          </View>
          <Pressable onPress={sair} hitSlop={12} style={styles.sair}>
            <ThemedText type="small" themeColor="textMuted">
              Início
            </ThemedText>
          </Pressable>
        </View>
        <View style={styles.progresso}>
          {PILARES.map((p, i) => (
            <View key={p.numero} style={[styles.progressoSeg, { backgroundColor: i <= passo ? theme.accent : theme.backgroundSelected }]} />
          ))}
        </View>

        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          <ThemedText type="small" themeColor="textSecondary">
            {pilar.descricao}
          </ThemedText>
          {pilar.perguntas.map((p) => (
            <PerguntaAnamnese key={p.id} pergunta={p} respostas={respostas} onChange={responder} />
          ))}
          {!pilarCompleto(respostas, pilar) && (
            <ThemedText type="small" themeColor="textMuted">
              Pode pular o que não souber — seu profissional completa depois.
            </ThemedText>
          )}
        </ScrollView>

        <View style={[styles.rodape, { borderTopColor: theme.border }]}>
          {passo > 0 && (
            <Pressable onPress={() => setPasso(passo - 1)} style={[styles.botaoSec, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">Anterior</ThemedText>
            </Pressable>
          )}
          <Pressable
            onPress={() => salvar(passo + 1)}
            disabled={salvando}
            style={[styles.botaoPri, { backgroundColor: theme.accent, opacity: salvando ? 0.6 : 1 }]}
          >
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              {salvando ? 'Salvando...' : ultimo ? 'Enviar' : 'Salvar e continuar'}
            </ThemedText>
          </Pressable>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  centro: { alignItems: 'center', justifyContent: 'center', padding: Spacing.four, gap: Spacing.three },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sair: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.one },
  progresso: { flexDirection: 'row', gap: 3, paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  progressoSeg: { flex: 1, height: 4, borderRadius: 2 },
  conteudo: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 720 : undefined,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.four,
    paddingBottom: Spacing.six,
  },
  rodape: { flexDirection: 'row', gap: Spacing.two, padding: Spacing.three, borderTopWidth: StyleSheet.hairlineWidth },
  botaoPri: { flex: 2, minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  botaoSec: { flex: 1, minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  botao: { minHeight: 48, minWidth: 200, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
});
