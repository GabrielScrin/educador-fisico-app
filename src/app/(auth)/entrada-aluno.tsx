import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AceiteTermos } from '@/components/aceite-termos';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';

// Entrada do aluno: o profissional gera um código no perfil do cliente; aqui o aluno cria a
// conta (ou entra, se já tem) e o código o vincula ao cliente. Depois disso o app só mostra a
// anamnese dele (src/app/aluno).
export default function EntradaAluno() {
  const theme = useTheme();
  const { entrarComoAluno } = useAuth();
  const [criarConta, setCriarConta] = useState(true);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aceito, setAceito] = useState(false);

  const pronto = email.trim() && senha.length >= 6 && codigo.trim().length >= 6 && (!criarConta || aceito) && !enviando;

  async function enviar() {
    if (!pronto) return;
    setEnviando(true);
    setErro(null);
    const mensagem = await entrarComoAluno({ email, senha, codigo: codigo.trim(), criarConta });
    setEnviando(false);
    if (mensagem) setErro(mensagem);
    // Sucesso: o layout raiz troca para a tela do aluno sozinho.
  }

  const input = [styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <View style={styles.cabecalho}>
            <ThemedText type="title">Sou aluno</ThemedText>
            <ThemedText type="default" themeColor="textMuted">
              Use o código que o seu profissional te passou para responder a sua anamnese.
            </ThemedText>
          </View>

          <View style={styles.alternar}>
            {[true, false].map((novo) => (
              <Pressable
                key={String(novo)}
                onPress={() => setCriarConta(novo)}
                style={[styles.aba, { backgroundColor: criarConta === novo ? theme.accent : theme.backgroundElement }]}
              >
                <ThemedText type="smallBold" style={{ color: criarConta === novo ? theme.onAccent : theme.text }}>
                  {novo ? 'Criar conta' : 'Já tenho conta'}
                </ThemedText>
              </Pressable>
            ))}
          </View>

          {erro && (
            <View style={styles.avisoErro}>
              <ThemedText type="small" style={{ color: theme.danger }}>
                {erro}
              </ThemedText>
            </View>
          )}

          <View style={styles.campo}>
            <ThemedText type="label" themeColor="textMuted">
              Código de convite
            </ThemedText>
            <TextInput
              value={codigo}
              onChangeText={(t) => setCodigo(t.toUpperCase())}
              placeholder="ABCD2345"
              placeholderTextColor={theme.textMuted}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              style={input}
            />
          </View>
          <View style={styles.campo}>
            <ThemedText type="label" themeColor="textMuted">
              E-mail
            </ThemedText>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="seu@email.com"
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={input}
            />
          </View>
          <View style={styles.campo}>
            <ThemedText type="label" themeColor="textMuted">
              Senha (mínimo 6 caracteres)
            </ThemedText>
            <TextInput
              value={senha}
              onChangeText={setSenha}
              placeholder="••••••••"
              placeholderTextColor={theme.textMuted}
              secureTextEntry
              style={input}
            />
          </View>

          {/* Quem já tem conta aceitou no cadastro (ou aceita na tela seguinte). */}
          {criarConta ? (
            <AceiteTermos marcado={aceito} onMudar={setAceito} aluno />
          ) : (
            <Pressable onPress={() => router.push('/(auth)/esqueci-senha')} style={styles.voltar}>
              <ThemedText type="smallBold" style={{ color: theme.accent }}>
                Esqueci minha senha
              </ThemedText>
            </Pressable>
          )}

          <Pressable
            onPress={enviar}
            disabled={!pronto}
            style={[styles.botao, { backgroundColor: theme.accent, opacity: pronto ? 1 : 0.5 }]}
          >
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              {enviando ? 'Entrando...' : 'Continuar'}
            </ThemedText>
          </Pressable>

          <Pressable onPress={() => router.back()} style={styles.voltar}>
            <ThemedText type="small" themeColor="textMuted">
              Voltar
            </ThemedText>
          </Pressable>
        </ScrollView>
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
    flexGrow: 1,
    justifyContent: 'center',
  },
  cabecalho: { gap: Spacing.one, marginBottom: Spacing.two },
  alternar: { flexDirection: 'row', gap: Spacing.two },
  aba: { flex: 1, minHeight: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  avisoErro: { borderRadius: Radius.md, padding: Spacing.two, backgroundColor: 'rgba(239, 68, 68, 0.12)' },
  campo: { gap: Spacing.one },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, fontSize: 16 },
  botao: { marginTop: Spacing.two, minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  voltar: { alignItems: 'center', paddingVertical: Spacing.two },
});
