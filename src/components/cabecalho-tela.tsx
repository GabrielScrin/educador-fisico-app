import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Cabeçalho das telas de detalhe: voltar, linha pequena em cima (cliente) e título.
export function CabecalhoTela({ cima, titulo, icone = 'arrow_back' }: { cima: string; titulo: string; icone?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.header, { borderBottomColor: theme.border }]}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={styles.botao}>
        <MaterialSymbol name={icone} size={22} color={theme.textSecondary} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <ThemedText type="label" themeColor="textMuted" numberOfLines={1}>
          {cima}
        </ThemedText>
        <ThemedText type="subtitle" numberOfLines={1}>
          {titulo}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  botao: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
