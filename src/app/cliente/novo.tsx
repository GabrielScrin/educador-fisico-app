import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import {
  CamposCliente,
  dadosDoForm,
  FORM_CLIENTE_VAZIO,
  validarFormCliente,
  type FormCliente,
} from '@/components/campos-cliente';
import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { criarCliente } from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';

export default function NovoCliente() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [form, setForm] = useState<FormCliente>(FORM_CLIENTE_VAZIO);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    if (salvando) return;
    const problema = validarFormCliente(form);
    setErro(problema);
    if (problema) return;
    setSalvando(true);
    const id = await criarCliente(db, dadosDoForm(form));
    router.replace({ pathname: '/cliente/[id]', params: { id: String(id) } });
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <ThemedText type="subtitle">Novo cliente</ThemedText>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={[styles.headerBotao, { backgroundColor: theme.backgroundElement }]}
          >
            <MaterialSymbol name="close" size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <CamposCliente valor={form} onChange={setForm} autoFocusNome />
          <ThemedText type="small" themeColor="textMuted">
            Só o nome é obrigatório. O resto pode ser preenchido depois, na anamnese ou na avaliação.
          </ThemedText>

          {erro ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {erro}
            </ThemedText>
          ) : null}

          <Pressable
            onPress={salvar}
            disabled={!form.nome.trim() || salvando}
            style={[styles.botao, { backgroundColor: theme.accent, opacity: !form.nome.trim() || salvando ? 0.5 : 1 }]}
          >
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              Salvar cliente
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBotao: { width: 36, height: 36, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  form: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 520 : undefined,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  botao: {
    marginTop: Spacing.two,
    minHeight: 52,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
