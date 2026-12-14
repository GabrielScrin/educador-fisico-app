import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import artes from '@/constants/artes-exercicios.json';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const PORNOME: Record<string, string> = artes.porNome;
const QUADROS: Record<string, string[]> = artes.quadros;

function normalizar(nome: string): string {
  return nome.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const INDICE = new Map(Object.entries(PORNOME).map(([nome, arte]) => [normalizar(nome), arte]));

// Só nome exato (sem diferenciar acento e caixa): mostrar a figura de outro exercício parecido
// ensinaria o movimento errado.
function quadrosDe(nome: string): string[] | null {
  const arte = INDICE.get(normalizar(nome));
  return arte ? QUADROS[arte] : null;
}

export function temFigura(nome: string): boolean {
  return quadrosDe(nome) !== null;
}

export function FiguraExercicio({ nome, tamanho, animar = false }: { nome: string; tamanho: number; animar?: boolean }) {
  const theme = useTheme();
  const quadros = quadrosDe(nome);
  const [passo, setPasso] = useState(0);
  const total = quadros?.length ?? 0;

  useEffect(() => {
    if (!animar || total < 2) return;
    const id = setInterval(() => setPasso((p) => p + 1), 800);
    return () => clearInterval(id);
  }, [animar, total]);

  if (!quadros) return null;
  // Vai e volta (0, 1, 2, 1, ...), como o movimento de verdade.
  const ciclo = Math.max(1, (total - 1) * 2);
  const i = passo % ciclo;
  const quadro = quadros[i < total ? i : ciclo - i];

  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 512 512" accessibilityLabel={`Ilustração: ${nome}`}>
      <Path d={quadro} fill={theme.text} fillRule="evenodd" />
    </Svg>
  );
}

// Crédito exigido pela licença das ilustrações (CC BY-SA 4.0).
export function CreditoIlustracoes() {
  return (
    <Pressable onPress={() => Linking.openURL('https://github.com/bryllim/workout-guide')} accessibilityRole="link">
      <ThemedText type="small" themeColor="textMuted" style={styles.credito}>
        Ilustrações: Workout Guide (Bryl Lim) e Everkinetic, licença CC BY-SA 4.0, recoloridas. Obtidas via GymMane.
      </ThemedText>
    </Pressable>
  );
}

export function ModalExercicio({ nome, onFechar }: { nome: string | null; onFechar: () => void }) {
  const theme = useTheme();
  return (
    <Modal visible={nome !== null} animationType="fade" transparent onRequestClose={onFechar}>
      <Pressable style={styles.fundo} onPress={onFechar}>
        <ThemedView style={[styles.caixa, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="subtitle">{nome}</ThemedText>
          <View style={styles.centro}>{nome ? <FiguraExercicio key={nome} nome={nome} tamanho={280} animar /> : null}</View>
          <CreditoIlustracoes />
          <Pressable onPress={onFechar} style={[styles.fechar, { backgroundColor: theme.backgroundSelected }]}>
            <ThemedText type="smallBold">Fechar</ThemedText>
          </Pressable>
        </ThemedView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(11,15,18,0.85)', justifyContent: 'center', alignItems: 'center', padding: Spacing.four },
  caixa: { width: '100%', maxWidth: 420, borderRadius: Radius.lg, padding: Spacing.four, gap: Spacing.three },
  centro: { alignItems: 'center' },
  credito: { fontSize: 11, lineHeight: 15 },
  fechar: { alignItems: 'center', paddingVertical: Spacing.two + 2, borderRadius: Radius.md },
});
