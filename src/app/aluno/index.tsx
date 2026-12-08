import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { LinksLegais } from '@/components/aceite-termos';
import { ExcluirConta } from '@/components/excluir-conta';
import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

// Início do aluno: o que ele pode fazer pelo celular (anamnese e o bem-estar antes do treino).
export default function InicioAluno() {
  const theme = useTheme();
  const { aluno } = useAuth();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          <View style={{ gap: Spacing.one }}>
            <ThemedText type="label" themeColor="textMuted">
              Olá
            </ThemedText>
            <ThemedText type="title">{aluno?.nome ?? 'Aluno'}</ThemedText>
          </View>

          <Opcao
            icone="ecg_heart"
            cor={theme.warning}
            titulo="Bem-estar de hoje"
            descricao="6 perguntas rápidas antes do treino. Ajudam o seu profissional a definir a intensidade do dia."
            onPress={() => router.push('/aluno/bem-estar')}
          />
          <Opcao
            icone="assignment"
            cor={theme.accent}
            titulo="Minha anamnese"
            descricao="Responda ou atualize as informações sobre a sua saúde e a sua rotina."
            onPress={() => router.push('/aluno/anamnese')}
          />

          <Pressable onPress={() => supabase.auth.signOut()} style={styles.sair}>
            <ThemedText type="small" themeColor="textMuted">
              Sair da conta
            </ThemedText>
          </Pressable>
          <LinksLegais />
          <ExcluirConta />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function Opcao(props: { icone: string; cor: string; titulo: string; descricao: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable onPress={props.onPress} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.topo}>
        <MaterialSymbol name={props.icone} size={24} color={props.cor} />
        <ThemedText type="subtitle" style={{ flex: 1 }}>
          {props.titulo}
        </ThemedText>
        <MaterialSymbol name="chevron_right" size={22} color={theme.textMuted} />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {props.descricao}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  conteudo: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: Spacing.three, gap: Spacing.three, flexGrow: 1, justifyContent: 'center' },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  topo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  sair: { alignItems: 'center', paddingVertical: Spacing.three },
});
