import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { VERSAO_TERMOS, type DocumentoLegal } from '@/constants/legal';
import { useTheme } from '@/hooks/use-theme';

export function TelaDocumentoLegal({ documento }: { documento: DocumentoLegal }) {
  const theme = useTheme();
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.conteudo}>
          {/* Aberto direto por link não há para onde voltar: vai para o início. */}
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.voltar}>
            <ThemedText type="smallBold" style={{ color: theme.accent }}>
              Voltar
            </ThemedText>
          </Pressable>
          <ThemedText type="title">{documento.titulo}</ThemedText>
          <ThemedText type="small" themeColor="textMuted">
            Versão de {VERSAO_TERMOS.split('-').reverse().join('/')}
          </ThemedText>
          {documento.secoes.map((secao) => (
            <View key={secao.titulo} style={styles.secao}>
              <ThemedText type="smallBold">{secao.titulo}</ThemedText>
              {secao.paragrafos.map((p) => (
                <ThemedText key={p} type="small" themeColor="textSecondary">
                  {p}
                </ThemedText>
              ))}
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  conteudo: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: Spacing.three, gap: Spacing.three },
  voltar: { alignSelf: 'flex-start', paddingVertical: Spacing.two },
  secao: { gap: Spacing.two },
});
