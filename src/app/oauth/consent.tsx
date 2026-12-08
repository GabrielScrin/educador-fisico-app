import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

type Pedido = { app: string; destino: string };

// Tela "Autorizar aplicativo" do login OAuth (Meta Muse e afins). O Supabase manda a pessoa para
// cá com ?authorization_id=…; funciona logada ou não. Ver supabase/functions/muse-mcp.
export default function Consentimento() {
  const theme = useTheme();
  const { session, carregando } = useAuth();
  const { authorization_id: id } = useLocalSearchParams<{ authorization_id?: string }>();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const usuario = session?.user.id;

  useEffect(() => {
    if (!id || !usuario) return;
    supabase.auth.oauth.getAuthorizationDetails(id).then(({ data, error }) => {
      if (error || !data) setErro('Este pedido expirou ou é inválido. Volte ao aplicativo e conecte de novo.');
      // Já autorizado antes: o Supabase devolve direto o endereço de volta.
      else if (!('authorization_id' in data)) window.location.assign(data.redirect_url);
      else setPedido({ app: data.client.name || 'Aplicativo sem nome', destino: data.redirect_uri });
    });
  }, [id, usuario]);

  async function entrar() {
    setOcupado(true);
    setErro(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    setOcupado(false);
    if (error) setErro('E-mail ou senha incorretos.');
  }

  async function decidir(autorizar: boolean) {
    if (!id || ocupado) return;
    setOcupado(true);
    const { data, error } = autorizar
      ? await supabase.auth.oauth.approveAuthorization(id)
      : await supabase.auth.oauth.denyAuthorization(id);
    if (error || !data) {
      setOcupado(false);
      setErro('Não foi possível concluir. Volte ao aplicativo e conecte de novo.');
      return;
    }
    window.location.assign(data.redirect_url);
  }

  const campo = [styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }];
  const botao = [styles.botao, { backgroundColor: theme.accent, opacity: ocupado ? 0.5 : 1 }];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <ThemedText type="title">Conectar aplicativo</ThemedText>

          {erro && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {erro}
            </ThemedText>
          )}

          {!id ? (
            <ThemedText>Abra esta página a partir do aplicativo que você quer conectar.</ThemedText>
          ) : carregando ? (
            <ThemedText themeColor="textMuted">Carregando…</ThemedText>
          ) : !session ? (
            <>
              <ThemedText themeColor="textMuted">Entre com a sua conta do Educador Físico.</ThemedText>
              <TextInput value={email} onChangeText={setEmail} placeholder="E-mail" placeholderTextColor={theme.textMuted} autoCapitalize="none" keyboardType="email-address" style={campo} />
              <TextInput value={senha} onChangeText={setSenha} placeholder="Senha" placeholderTextColor={theme.textMuted} secureTextEntry onSubmitEditing={entrar} style={campo} />
              <Pressable onPress={entrar} disabled={ocupado} style={botao}>
                <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                  Entrar
                </ThemedText>
              </Pressable>
            </>
          ) : pedido ? (
            <>
              <ThemedText>
                <ThemedText type="smallBold">{pedido.app}</ThemedText> quer ler dados da conta {session.user.email}.
              </ThemedText>
              <View style={[styles.cartao, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="smallBold">Vai poder ler (sem alterar nada):</ThemedText>
                <ThemedText type="small">
                  Nome, idade, sexo e objetivo; treinos prescritos; sessões (esforço, dor, frequência cardíaca, cargas) e prontidão. Profissional: dos alunos liberados. Aluno: só os próprios.
                </ThemedText>
                <ThemedText type="small" themeColor="textMuted">
                  Não inclui telefone, anamnese nem notas das sessões.
                </ThemedText>
                <ThemedText type="small" style={{ color: theme.warning }}>
                  São dados de saúde e passam a ser tratados pela empresa dona do aplicativo, fora do Educador Físico. Menores de 18 anos precisam da autorização de um responsável.
                </ThemedText>
                <ThemedText type="small" themeColor="textMuted">
                  Depois de autorizar, você volta para: {pedido.destino}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textMuted">
                Só autorize se foi você quem começou esta conexão.
              </ThemedText>
              <Pressable onPress={() => decidir(true)} disabled={ocupado} style={botao}>
                <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                  Autorizar
                </ThemedText>
              </Pressable>
              <Pressable onPress={() => decidir(false)} disabled={ocupado} style={styles.botao}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  Recusar
                </ThemedText>
              </Pressable>
              <Pressable onPress={() => { setPedido(null); supabase.auth.signOut(); }} style={styles.botao}>
                <ThemedText type="small" themeColor="textMuted">
                  Entrar com outra conta
                </ThemedText>
              </Pressable>
            </>
          ) : (
            !erro && <ThemedText themeColor="textMuted">Carregando o pedido…</ThemedText>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  form: { width: '100%', maxWidth: 460, alignSelf: 'center', padding: Spacing.three, gap: Spacing.three },
  cartao: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, fontSize: 16 },
  botao: { minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
});
