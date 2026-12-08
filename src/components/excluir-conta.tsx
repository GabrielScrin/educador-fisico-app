import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useDialogo } from '@/components/dialogo';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { apagarDadosLocais } from '@/db/migrate';
import { useAuth } from '@/hooks/use-auth';
import { useSync } from '@/hooks/use-sync';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

const PALAVRA = 'EXCLUIR';

// Exclusão definitiva da conta (LGPD). A nuvem apaga em cascata a partir do usuário
// (supabase/migrations/20261211_excluir_conta.sql). Precisa digitar a palavra para confirmar.
export function ExcluirConta() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const alertar = useDialogo();
  const { aluno } = useAuth();
  const { estado } = useSync();
  const [aberto, setAberto] = useState(false);
  const [confirmacao, setConfirmacao] = useState('');
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Sincronização em andamento poderia regravar no aparelho o que acabou de ser apagado.
  const pronto = confirmacao.trim().toUpperCase() === PALAVRA && !excluindo && estado !== 'sincronizando';

  async function excluir() {
    if (!pronto) return;
    setExcluindo(true);
    setErro(null);
    const { error } = await supabase.rpc('excluir_minha_conta');
    if (error) {
      setErro(`Não foi possível excluir. Confira a internet e tente de novo. (${error.message})`);
      setExcluindo(false);
      return;
    }
    try {
      // Conta de aluno não grava nada no banco local, que pode ser o de um profissional.
      if (!aluno) await apagarDadosLocais(db);
    } catch (e) {
      console.error('Falha ao apagar os dados locais:', e);
      alertar('Conta excluída', 'Não foi possível limpar os dados deste aparelho. Desinstale o app ou limpe os dados do navegador.');
    }
    // 'local': o usuário já não existe no servidor, só falta esquecer a sessão aqui.
    await supabase.auth.signOut({ scope: 'local' });
  }

  return (
    <View style={styles.bloco}>
      <Pressable onPress={() => setAberto(!aberto)} style={styles.abrir}>
        <ThemedText type="smallBold" style={{ color: theme.danger }}>
          Excluir minha conta
        </ThemedText>
      </Pressable>
      {aberto && (
        <View style={styles.form}>
          <ThemedText type="small" themeColor="textSecondary">
            {aluno
              ? 'Seu acesso é apagado. O que você já respondeu continua no prontuário do seu profissional: peça a ele para excluir.'
              : 'Apaga para sempre a sua conta, os alunos, as avaliações, os treinos e as sessões, na nuvem e neste aparelho. Não dá para desfazer. Salve antes os relatórios que precisar.'}
          </ThemedText>
          <TextInput
            value={confirmacao}
            onChangeText={setConfirmacao}
            placeholder={`Digite ${PALAVRA} para confirmar`}
            placeholderTextColor={theme.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            style={[styles.input, { backgroundColor: theme.backgroundSelected, color: theme.text }]}
          />
          {erro && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {erro}
            </ThemedText>
          )}
          <Pressable
            onPress={excluir}
            disabled={!pronto}
            style={[styles.botao, { backgroundColor: theme.danger, opacity: pronto ? 1 : 0.4 }]}
          >
            <ThemedText type="smallBold">{excluindo ? 'Excluindo...' : 'Excluir definitivamente'}</ThemedText>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { alignSelf: 'stretch' },
  abrir: { padding: Spacing.three },
  form: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, fontSize: 16 },
  botao: { minHeight: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
