import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AceiteTermos, dadosDoAceite } from '@/components/aceite-termos';
import { ExcluirConta } from '@/components/excluir-conta';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

// Para quem já tinha conta antes dos termos (ou quando a versão deles muda): o app só abre depois
// do aceite. Precisa de internet uma única vez.
export default function Aceite() {
  const theme = useTheme();
  const { aluno } = useAuth();
  const [marcado, setMarcado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function aceitar() {
    if (!marcado || salvando) return;
    setSalvando(true);
    setErro(null);
    const { error } = await supabase.auth.updateUser({ data: dadosDoAceite() });
    setSalvando(false);
    // Deu certo: a sessão atualiza e o layout raiz libera o app sozinho.
    if (error) setErro('Não foi possível registrar o aceite. Confira a internet e tente de novo.');
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.conteudo}>
          <ThemedText type="title">Termos e privacidade</ThemedText>
          <ThemedText type="default" themeColor="textMuted">
            Leia e aceite para continuar usando o app.
          </ThemedText>
          <AceiteTermos marcado={marcado} onMudar={setMarcado} aluno={!!aluno} />
          {erro && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {erro}
            </ThemedText>
          )}
          <Pressable
            onPress={aceitar}
            disabled={!marcado || salvando}
            style={[styles.botao, { backgroundColor: theme.accent, opacity: marcado && !salvando ? 1 : 0.5 }]}
          >
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              {salvando ? 'Salvando...' : 'Aceitar e continuar'}
            </ThemedText>
          </Pressable>
          <Pressable onPress={() => supabase.auth.signOut()} style={styles.sair}>
            <ThemedText type="small" themeColor="textMuted">
              Sair da conta
            </ThemedText>
          </Pressable>
          <ExcluirConta />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  conteudo: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: Spacing.three, gap: Spacing.three, flexGrow: 1, justifyContent: 'center' },
  botao: { minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  sair: { alignItems: 'center', paddingVertical: Spacing.two },
});
