import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols';
import { useFonts } from 'expo-font';
import { Stack, Theme, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { useEffect } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';

import { DialogoProvider } from '@/components/dialogo';
import { MenuLateral } from '@/components/menu-lateral';
import { VERSAO_TERMOS } from '@/constants/legal';
import { Colors } from '@/constants/theme';
import { applyMigrations } from '@/db/migrate';
import { AssinaturaProvider, useAssinatura } from '@/hooks/use-assinatura';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { LARGURA_MAX_CONTEUDO, useLayoutDesktop } from '@/hooks/use-layout-desktop';
import { SyncProvider } from '@/hooks/use-sync';
import { configurarPwaWeb } from '@/lib/pwa-web';

SplashScreen.preventAutoHideAsync();

const NAV_THEME: Theme = {
  dark: true,
  colors: {
    primary: Colors.dark.accent,
    background: Colors.dark.background,
    card: Colors.dark.backgroundElement,
    text: Colors.dark.text,
    border: Colors.dark.border,
    notification: Colors.dark.danger,
  },
  fonts: {
    regular: { fontFamily: 'Inter_400Regular', fontWeight: '400' },
    medium: { fontFamily: 'Inter_500Medium', fontWeight: '500' },
    bold: { fontFamily: 'Inter_700Bold', fontWeight: '700' },
    heavy: { fontFamily: 'Inter_800ExtraBold', fontWeight: '800' },
  },
};

// Largura máxima das telas de detalhe na web (no celular fica undefined: a tela já ocupa tudo).
const AREA_WEB: ViewStyle | undefined =
  Platform.OS === 'web' ? { flex: 1, width: '100%', maxWidth: LARGURA_MAX_CONTEUDO, alignSelf: 'center' } : undefined;

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="educador-fisico.db" onInit={applyMigrations}>
      <AuthProvider>
       <AssinaturaProvider>
        <SyncProvider>
          <ThemeProvider value={NAV_THEME}>
            <DialogoProvider>
              <StatusBar style="light" />
              <RootNavigator />
            </DialogoProvider>
          </ThemeProvider>
        </SyncProvider>
       </AssinaturaProvider>
      </AuthProvider>
    </SQLiteProvider>
  );
}

// useFonts precisa rodar aqui dentro, não em RootLayout: `SQLiteProvider` é memoizado com um
// comparador que ignora `children` (só compara databaseName/onInit/etc — ver
// node_modules/expo-sqlite/build/hooks.js), então depois do primeiro render ele nunca mais
// atualiza a árvore de filhos. Se `fontsLoaded` fosse calculado em RootLayout e só passado como
// prop pra baixo, ficaria "congelado" no valor que existia no instante em que o provider montou
// (quase sempre `false`) — a splash screen nunca sumia. Achado testando no device físico.
function RootNavigator() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    MaterialSymbols_400Regular,
  });
  const { session, carregando, aluno } = useAuth();
  const desktop = useLayoutDesktop();
  const { liberado } = useAssinatura();
  const pronto = fontsLoaded && !carregando;
  // Sem o aceite da versão atual dos termos, a conta só enxerga a tela de aceite.
  const aceitou = session?.user.user_metadata?.termos_versao === VERSAO_TERMOS;

  useEffect(() => {
    if (pronto) SplashScreen.hideAsync();
  }, [pronto]);

  // PWA: só na web, e só depois que o app está de pé — não bloqueia o primeiro carregamento.
  // Ver public/sw.js (cache do shell, não garante offline completo) e src/lib/pwa-web.ts.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    configurarPwaWeb();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((erro) => {
        console.error('Falha ao registrar service worker:', erro);
      });
    }
  }, []);

  if (!pronto) return null;

  const navegacao = (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={aceitou && !!aluno}>
        <Stack.Screen name="aluno/index" />
        <Stack.Screen name="aluno/anamnese" />
        <Stack.Screen name="aluno/bem-estar" />
      </Stack.Protected>
      <Stack.Protected guard={aceitou && !aluno && liberado}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="cliente/novo" options={{ presentation: 'modal', contentStyle: AREA_WEB }} />
        <Stack.Screen name="cliente/[id]" options={{ contentStyle: AREA_WEB }} />
        <Stack.Screen name="cliente/[id]/editar" options={{ presentation: 'modal', contentStyle: AREA_WEB }} />
        <Stack.Screen name="cliente/[id]/anamnese" options={{ contentStyle: AREA_WEB }} />
        <Stack.Screen name="cliente/[id]/avaliacao" options={{ contentStyle: AREA_WEB }} />
        <Stack.Screen name="cliente/[id]/avaliacao-form" options={{ presentation: 'modal', contentStyle: AREA_WEB }} />
        <Stack.Screen name="cliente/[id]/calendario" options={{ contentStyle: AREA_WEB }} />
        <Stack.Screen name="cliente/[id]/treino-form" options={{ presentation: 'modal', contentStyle: AREA_WEB }} />
        <Stack.Screen name="cliente/[id]/prontidao" options={{ contentStyle: AREA_WEB }} />
        <Stack.Screen name="cliente/[id]/progresso" options={{ contentStyle: AREA_WEB }} />
        <Stack.Screen name="sessao/[id]" options={{ gestureEnabled: false, contentStyle: AREA_WEB }} />
        <Stack.Screen name="sessao/[id]/resumo" options={{ gestureEnabled: false, contentStyle: AREA_WEB }} />
        <Stack.Screen name="escalas" options={{ presentation: 'modal', contentStyle: AREA_WEB }} />
      </Stack.Protected>
      {/* Depois das abas: só vira a tela inicial quando o acesso acaba. */}
      <Stack.Protected guard={aceitou && !aluno}>
        <Stack.Screen name="assinatura" options={{ contentStyle: AREA_WEB }} />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !aceitou}>
        <Stack.Screen name="aceite" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Autorização de aplicativo conectado: abre com ou sem sessão. */}
      <Stack.Screen name="oauth/consent" options={{ contentStyle: AREA_WEB }} />
      {/* Também públicas: documentos legais e destino do e-mail de redefinição de senha. */}
      <Stack.Screen name="privacidade" />
      <Stack.Screen name="termos" />
      <Stack.Screen name="redefinir-senha" />
    </Stack>
  );

  // Na web de computador, quem está logado navega por um menu fixo ao lado de todas as telas
  // (inclusive as de detalhe). Visitante e celular veem só a navegação normal.
  return (
    <View style={styles.fundoWeb}>
      {desktop && aceitou && !aluno && liberado ? (
        <View style={styles.shell}>
          <MenuLateral />
          <View style={styles.areaShell}>{navegacao}</View>
        </View>
      ) : (
        navegacao
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fundoWeb: Platform.select({
    web: { flex: 1, width: '100%', backgroundColor: Colors.dark.background },
    default: { flex: 1 },
  }),
  shell: { flex: 1, flexDirection: 'row' },
  areaShell: { flex: 1, minWidth: 0 },
});
