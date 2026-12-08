import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { URL_WEB } from '@/constants/legal';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

// Pede o e-mail de redefinição. O link abre a versão web (/redefinir-senha), também para quem usa
// o app instalado: depois de trocar a senha, é só voltar e entrar.
export default function EsqueciSenha() {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar() {
    if (!email.trim() || enviando) return;
    setEnviando(true);
    setErro(null);
    const origem = Platform.OS === 'web' ? window.location.origin : URL_WEB;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${origem}/redefinir-senha`,
    });
    setEnviando(false);
    if (error) setErro('Não foi possível enviar agora. Confira o e-mail e a internet e tente de novo em alguns minutos.');
    else setEnviado(true);
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.form}>
          <ThemedText type="title">Esqueci minha senha</ThemedText>
          <ThemedText type="default" themeColor="textMuted">
            {enviado
              ? `Se existir uma conta com ${email.trim()}, o link para criar uma nova senha chega em alguns minutos. Olhe também o spam.`
              : 'Informe o e-mail da conta para receber o link de redefinição.'}
          </ThemedText>

          {erro && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {erro}
            </ThemedText>
          )}

          {!enviado && (
            <>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="seu@email.com"
                placeholderTextColor={theme.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
              />
              <Pressable
                onPress={enviar}
                disabled={!email.trim() || enviando}
                style={[styles.botao, { backgroundColor: theme.accent, opacity: !email.trim() || enviando ? 0.5 : 1 }]}
              >
                <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                  {enviando ? 'Enviando...' : 'Enviar link'}
                </ThemedText>
              </Pressable>
            </>
          )}

          <Pressable onPress={() => router.back()} style={styles.voltar}>
            <ThemedText type="small" themeColor="textMuted">
              Voltar
            </ThemedText>
          </Pressable>
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, justifyContent: 'center' },
  form: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 420 : undefined,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, fontSize: 16 },
  botao: { minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  voltar: { alignItems: 'center', paddingVertical: Spacing.two },
});
