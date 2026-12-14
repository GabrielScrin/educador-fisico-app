import { StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaterialSymbol } from '@/components/material-symbol';
import { Colors, Fonts } from '@/constants/theme';
import { LARGURA_MAX_CONTEUDO, useLayoutDesktop } from '@/hooks/use-layout-desktop';

const ICONE: Record<string, string> = {
  index: 'group',
  'treino-ativo': 'ecg_heart',
  evolucao: 'monitoring',
  exercicios: 'fitness_center',
  ajustes: 'settings',
};

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const desktop = useLayoutDesktop();

  return (
    <Tabs
      tabBar={desktop ? () => null : undefined}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: Colors.dark.accent,
        tabBarInactiveTintColor: Colors.dark.textMuted,
        tabBarStyle: desktop
          ? undefined
          : [styles.tabBar, { height: 64 + insets.bottom, paddingBottom: insets.bottom }],
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ color, size }) => (
          <MaterialSymbol name={ICONE[route.name] ?? 'circle'} color={color as string} size={size} />
        ),
        // No desktop, a área das abas fica centralizada numa largura confortável.
        sceneStyle: desktop ? styles.areaDesktop : undefined,
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Clientes' }} />
      <Tabs.Screen name="treino-ativo" options={{ title: 'Treino ativo' }} />
      <Tabs.Screen name="exercicios" options={{ title: 'Exercícios' }} />
      <Tabs.Screen name="evolucao" options={{ title: 'Evolução' }} />
      <Tabs.Screen name="ajustes" options={{ title: 'Ajustes' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.dark.backgroundElement,
    borderTopColor: Colors.dark.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  tabLabel: {
    fontFamily: Fonts.bold,
    // Sem maiúsculas: com cinco abas, os nomes saíam cortados no celular.
    fontSize: 10,
  },
  areaDesktop: {
    flex: 1,
    width: '100%',
    maxWidth: LARGURA_MAX_CONTEUDO,
    alignSelf: 'center',
  },
});
