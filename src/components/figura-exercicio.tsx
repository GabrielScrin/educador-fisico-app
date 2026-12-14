import { useEffect, useState } from 'react';
import { Linking, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ARQUIVOS_ARTE } from '@/constants/artes-arquivos';
import artes from '@/constants/artes-exercicios.json';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const PORNOME: Record<string, string> = artes.porNome;

function normalizar(nome: string): string {
  return nome.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const INDICE = new Map(Object.entries(PORNOME).map(([nome, arte]) => [normalizar(nome), arte]));

// Só nome exato (sem diferenciar acento e caixa): mostrar a figura de outro exercício parecido
// ensinaria o movimento errado.
function arteDe(nome: string): string | null {
  return INDICE.get(normalizar(nome)) ?? null;
}

export function temFigura(nome: string): boolean {
  return arteDe(nome) !== null;
}

const lidas = new Map<string, Promise<string[]>>();

async function lerArte(arte: string): Promise<string[]> {
  const asset = Asset.fromModule(ARQUIVOS_ARTE[arte]);
  let texto: string;
  if (Platform.OS === 'web') {
    const resposta = await fetch(asset.uri);
    if (!resposta.ok) throw new Error(`Ilustração ${arte}: ${resposta.status}`);
    texto = await resposta.text();
  } else {
    await asset.downloadAsync();
    texto = await new File(asset.localUri!).text();
  }
  return texto.split('\n').filter(Boolean);
}

function useQuadros(arte: string | null): string[] | null {
  const [lido, setLido] = useState<{ arte: string; quadros: string[] } | null>(null);

  useEffect(() => {
    if (!arte) return;
    let ativo = true;
    let pedido = lidas.get(arte);
    if (!pedido) {
      pedido = lerArte(arte);
      lidas.set(arte, pedido);
    }
    pedido.then(
      (quadros) => ativo && setLido({ arte, quadros }),
      (erro) => {
        lidas.delete(arte); // tenta de novo na próxima vez que aparecer
        console.warn(erro);
      }
    );
    return () => {
      ativo = false;
    };
  }, [arte]);

  return lido && lido.arte === arte ? lido.quadros : null;
}

export function FiguraExercicio({ nome, tamanho, animar = false }: { nome: string; tamanho: number; animar?: boolean }) {
  const theme = useTheme();
  const arte = arteDe(nome);
  const quadros = useQuadros(arte);
  const [passo, setPasso] = useState(0);
  const total = quadros?.length ?? 0;

  useEffect(() => {
    if (!animar || total < 2) return;
    const id = setInterval(() => setPasso((p) => p + 1), 800);
    return () => clearInterval(id);
  }, [animar, total]);

  if (!arte) return null;
  // Reserva o espaço enquanto o arquivo é lido, para a tela não pular.
  if (!quadros) return <View style={{ width: tamanho, height: tamanho }} />;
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
        Ilustrações: Workout Guide (Bryl Lim), Everkinetic e Open Exercise Art (Alex Mollard), licença CC BY-SA 4.0, recoloridas. Obtidas via GymMane.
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
