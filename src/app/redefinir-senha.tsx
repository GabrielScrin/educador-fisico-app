import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { criarClienteRecuperacao } from '@/lib/supabase';

// Destino do link do e-mail de redefinição (só web). Os tokens chegam no "#..." do endereço; são
// lidos já na carga do módulo, antes de a navegação mexer na URL.
const HASH = typeof window !== 'undefined' && window.location ? window.location.hash.slice(1) : '';
const parametros = new URLSearchParams(HASH);

export default function RedefinirSenha() {
  const theme = useTheme();
  const accessToken = parametros.get('access_token');
  const refreshToken = parametros.get('refresh_token');
  const linkValido = parametros.get('type') === 'recovery' && !!accessToken && !!refreshToken;
  const [senha, setSenha] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [pronta, setPronta] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    if (!linkValido || senha.length < 6 || salvando) return;
    setSalvando(true);
    setErro(null);
    // Cliente separado: a sessão do link não substitui nem encerra a que estiver aberta no app.
    const cliente = criarClienteRecuperacao();
    const { error: erroSessao } = await cliente.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    const { error } = erroSessao ? { error: erroSessao } : await cliente.auth.updateUser({ password: senha });
    setSalvando(false);
    if (error) {
      setErro(
        error.message.includes('different from the old')
          ? 'A nova senha precisa ser diferente da anterior.'
          : 'Não foi possível trocar a senha. O link pode ter vencido: peça um novo.',
      );
      return;
    }
    await cliente.auth.signOut({ scope: 'local' });
    setPronta(true);
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.form}>
          <ThemedText type="title">{pronta ? 'Senha trocada' : 'Nova senha'}</ThemedText>
          <ThemedText type="default" themeColor="textMuted">
            {pronta
              ? 'Entre no app com a nova senha.'
              : linkValido
                ? 'Escolha uma senha com pelo menos 6 caracteres.'
                : 'Este link é inválido ou já venceu. Peça um novo em "Esqueci minha senha".'}
          </ThemedText>

          {erro && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {erro}
            </ThemedText>
          )}

          {linkValido && !pronta && (
            <>
              <TextInput
                value={senha}
                onChangeText={setSenha}
                placeholder="••••••••"
                placeholderTextColor={theme.textMuted}
                secureTextEntry
                style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
              />
              <Pressable
                onPress={salvar}
                disabled={senha.length < 6 || salvando}
                style={[styles.botao, { backgroundColor: theme.accent, opacity: senha.length < 6 || salvando ? 0.5 : 1 }]}
              >
                <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                  {salvando ? 'Salvando...' : 'Salvar nova senha'}
                </ThemedText>
              </Pressable>
            </>
          )}

          <Pressable onPress={() => router.replace('/')} style={styles.voltar}>
            <ThemedText type="small" themeColor="textMuted">
              Ir para o início
            </ThemedText>
          </Pressable>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, justifyContent: 'center' },
  form: { width: '100%', maxWidth: 420, alignSelf: 'center', padding: Spacing.three, gap: Spacing.three },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, fontSize: 16 },
  botao: { minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  voltar: { alignItems: 'center', paddingVertical: Spacing.two },
});
