import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CabecalhoTela } from '@/components/cabecalho-tela';
import { useDialogo } from '@/components/dialogo';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { hojeIso } from '@/constants/avaliacao';
import { indiceBemEstar, ITENS_BEM_ESTAR } from '@/constants/prontidao';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

// Índice de bem-estar do dia (prontidão, etapa 05), respondido pelo aluno antes do treino.
export default function BemEstarAluno() {
  const theme = useTheme();
  const alertar = useDialogo();
  const [pontos, setPontos] = useState<Record<string, number>>({});
  const [enviando, setEnviando] = useState(false);
  const [indiceEnviado, setIndiceEnviado] = useState<number | null>(null);
  const indice = indiceBemEstar(pontos);

  async function enviar() {
    if (indice === null || enviando) return;
    setEnviando(true);
    const { data, error } = await supabase.rpc('registrar_meu_bem_estar', { p_data: hojeIso(), p_pontos: pontos });
    setEnviando(false);
    if (error) {
      alertar('Não foi possível enviar', error.message);
      return;
    }
    setIndiceEnviado(data as number);
  }

  if (indiceEnviado !== null) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <CabecalhoTela cima="Bem-estar" titulo="Enviado" />
          <View style={styles.centro}>
            <ThemedText type="title">Tudo certo!</ThemedText>
            <ThemedText type="default" themeColor="textMuted" style={{ textAlign: 'center' }}>
              Seu bem-estar de hoje foi enviado ao seu profissional. Bom treino!
            </ThemedText>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <CabecalhoTela cima="Antes do treino" titulo="Bem-estar de hoje" />
        <ScrollView contentContainerStyle={styles.conteudo}>
          <ThemedText type="small" themeColor="textSecondary">
            Escolha a opção que melhor descreve como você está hoje.
          </ThemedText>
          {ITENS_BEM_ESTAR.map((item) => (
            <View key={item.id} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">{item.titulo}</ThemedText>
              <View style={styles.chips}>
                {item.opcoes.map((rotulo, k) => {
                  const pts = 5 - k;
                  const ativo = pontos[item.id] === pts;
                  return (
                    <Pressable key={pts} onPress={() => setPontos((p) => ({ ...p, [item.id]: pts }))} style={[styles.chip, { backgroundColor: ativo ? theme.accent : theme.backgroundSelected }]}>
                      <ThemedText type="small" style={{ color: ativo ? theme.onAccent : theme.text }}>
                        {rotulo}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
          <Pressable onPress={enviar} disabled={indice === null || enviando} style={[styles.enviar, { backgroundColor: theme.accent, opacity: indice === null || enviando ? 0.4 : 1 }]}>
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              {enviando ? 'Enviando...' : 'Enviar'}
            </ThemedText>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four, gap: Spacing.three },
  conteudo: { width: '100%', maxWidth: Platform.OS === 'web' ? 720 : undefined, alignSelf: 'center', padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.six },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Radius.md },
  enviar: { minHeight: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
});
