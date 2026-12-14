import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LinksLegais } from '@/components/aceite-termos';
import { ExcluirConta } from '@/components/excluir-conta';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { DIAS_TESTE, LINK_GERENCIAR, LINK_PAGAMENTO, PRECO_MENSAL } from '@/constants/assinatura';
import { Radius, Spacing } from '@/constants/theme';
import { useAssinatura, type Acesso } from '@/hooks/use-assinatura';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

export function descreverAcesso(acesso: Acesso | null): string {
  if (!acesso) return 'Consultando...';
  const dias = acesso.ate ? Math.ceil((Date.parse(acesso.ate) - Date.now()) / 86400000) : 0;
  if (acesso.situacao === 'assinante') return 'Assinatura ativa.';
  if (acesso.situacao === 'bonus' && acesso.ate)
    return `Bônus: acesso grátis até ${new Date(acesso.ate).toLocaleDateString('pt-BR')}.`;
  if (acesso.situacao === 'cortesia') return 'Acesso de cortesia, sem cobrança.';
  if (acesso.situacao === 'teste' && dias > 0) return `Teste grátis: ${dias === 1 ? 'último dia' : `faltam ${dias} dias`}.`;
  if (acesso.situacao === 'livre') return 'Acesso liberado.';
  return `Seu acesso terminou. Assine para continuar; seus dados continuam salvos.`;
}

// Única tela do profissional quando o teste acaba; também aberta por Ajustes.
export default function Assinatura() {
  const theme = useTheme();
  const { session } = useAuth();
  const { acesso, liberado, atualizar } = useAssinatura();
  const [conferindo, setConferindo] = useState(false);
  // Quem está no bônus não vê o botão: não faz sentido pagar antes de ele acabar.
  const pagante = ['assinante', 'cortesia', 'bonus'].includes(acesso?.situacao ?? '');

  function assinar() {
    if (!session) return;
    // sck volta no aviso da Hotmart e liga o pagamento a esta conta (ver functions/hotmart-webhook).
    const dados = `sck=${session.user.id}&email=${encodeURIComponent(session.user.email ?? '')}`;
    Linking.openURL(`${LINK_PAGAMENTO}${LINK_PAGAMENTO.includes('?') ? '&' : '?'}${dados}`);
  }

  async function conferir() {
    setConferindo(true);
    await atualizar().finally(() => setConferindo(false));
  }

  const secundario = [styles.botao, { backgroundColor: theme.backgroundElement }];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.conteudo}>
          <ThemedText type="label" themeColor="textMuted">
            ARCO Move
          </ThemedText>
          <ThemedText type="title">Assinatura</ThemedText>
          <ThemedText themeColor="textSecondary">{descreverAcesso(acesso)}</ThemedText>

          {!pagante && (
            <>
              <ThemedText type="subtitle">{PRECO_MENSAL} por mês</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Alunos ilimitados, avaliações, treinos, sessões e galeria de exercícios. Pagamento pela Hotmart, cobrado a partir
                do momento em que você assina e renovado todo mês até cancelar. Use o e-mail desta conta. Os {DIAS_TESTE} dias grátis não pedem cartão.
              </ThemedText>
              <Pressable onPress={assinar} accessibilityRole="link" style={[styles.botao, { backgroundColor: theme.accent }]}>
                <ThemedText type="smallBold" style={{ color: theme.background }}>
                  Assinar
                </ThemedText>
              </Pressable>
              <Pressable onPress={conferir} disabled={conferindo} style={secundario}>
                <ThemedText type="smallBold">{conferindo ? 'Conferindo...' : 'Já paguei'}</ThemedText>
              </Pressable>
            </>
          )}

          {!!LINK_GERENCIAR && (
            <Pressable onPress={() => Linking.openURL(LINK_GERENCIAR)} accessibilityRole="link" style={secundario}>
              <ThemedText type="smallBold">Gerenciar ou cancelar</ThemedText>
            </Pressable>
          )}

          {liberado ? (
            <Pressable onPress={() => router.back()} style={secundario}>
              <ThemedText type="smallBold">Voltar</ThemedText>
            </Pressable>
          ) : (
            <>
              <Pressable onPress={() => supabase.auth.signOut()} style={secundario}>
                <ThemedText type="smallBold">Sair da conta</ThemedText>
              </Pressable>
              <ExcluirConta />
            </>
          )}
          <LinksLegais />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  conteudo: { padding: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 480, alignSelf: 'center' },
  botao: { minHeight: 56, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
