import { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CreditoIlustracoes, FiguraExercicio, ModalExercicio, temFigura } from '@/components/figura-exercicio';
import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { EXERCICIOS_SUGERIDOS } from '@/constants/treino';
import { useTheme } from '@/hooks/use-theme';

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Galeria de exercícios: o profissional procura o movimento e mostra a figura animada ao aluno.
export default function Exercicios() {
  const theme = useTheme();
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState<string | null>(null);
  const [grupo, setGrupo] = useState<string | null>(null);

  const secoes = useMemo(() => {
    const t = normalizar(busca.trim());
    return EXERCICIOS_SUGERIDOS.filter((g) => !grupo || g.grupo === grupo).map((g) => ({
      title: g.grupo,
      data: g.nomes.filter((n) => temFigura(n) && normalizar(n).includes(t)),
    })).filter((s) => s.data.length > 0);
  }, [busca, grupo]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.topo}>
          <ThemedText type="subtitle">Exercícios</ThemedText>
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Buscar exercício"
            placeholderTextColor={theme.textMuted}
            style={[styles.busca, { backgroundColor: theme.backgroundElement, color: theme.text }]}
          />
        </View>
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtros} keyboardShouldPersistTaps="handled">
            {[null, ...EXERCICIOS_SUGERIDOS.map((g) => g.grupo)].map((g) => (
              <Pressable
                key={g ?? 'todos'}
                onPress={() => setGrupo(g)}
                accessibilityRole="button"
                accessibilityState={{ selected: grupo === g }}
                style={[styles.filtro, { backgroundColor: grupo === g ? theme.accent : theme.backgroundElement }]}
              >
                <ThemedText type="smallBold" style={grupo === g ? { color: theme.background } : undefined}>
                  {g ?? 'Todos'}
                </ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        </View>
        <SectionList
          sections={secoes}
          keyExtractor={(nome) => nome}
          contentContainerStyle={styles.lista}
          initialNumToRender={8}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <ThemedText type="label" themeColor="textSecondary" style={styles.grupo}>
              {section.title}
            </ThemedText>
          )}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => setAberto(item)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.item, { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement }]}
            >
              <FiguraExercicio nome={item} tamanho={72} />
              <ThemedText type="smallBold" style={{ flex: 1 }}>
                {item}
              </ThemedText>
              <MaterialSymbol name="play_circle" size={24} color={theme.accent} />
            </Pressable>
          )}
          ListEmptyComponent={
            <ThemedText type="small" themeColor="textSecondary">
              Nenhum exercício com esse nome.
            </ThemedText>
          }
          ListFooterComponent={<CreditoIlustracoes />}
        />
      </SafeAreaView>
      <ModalExercicio nome={aberto} onFechar={() => setAberto(null)} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topo: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, gap: Spacing.two },
  busca: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
  filtros: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, gap: Spacing.two },
  filtro: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  lista: { padding: Spacing.three, gap: Spacing.two },
  grupo: { paddingTop: Spacing.two },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, borderRadius: Radius.md, padding: Spacing.two, paddingRight: Spacing.three },
});
