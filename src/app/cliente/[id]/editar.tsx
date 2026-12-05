import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import {
  CamposCliente,
  dadosDoForm,
  FORM_CLIENTE_VAZIO,
  formDeCliente,
  validarFormCliente,
  type FormCliente,
} from '@/components/campos-cliente';
import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { atualizarCliente, buscarCliente, excluirCliente } from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';
import { useDialogo } from '@/components/dialogo';

export default function EditarCliente() {
  const alertar = useDialogo();
  const { id } = useLocalSearchParams<{ id: string }>();
  const clienteId = Number(id);
  const db = useSQLiteContext();
  const theme = useTheme();
  const [form, setForm] = useState<FormCliente>(FORM_CLIENTE_VAZIO);
  const [erro, setErro] = useState<string | null>(null);
  const [carregado, setCarregado] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    buscarCliente(db, clienteId).then((cliente) => {
      if (cliente) setForm(formDeCliente(cliente));
      setCarregado(true);
    });
  }, [db, clienteId]);

  async function salvar() {
    if (salvando) return;
    const problema = validarFormCliente(form);
    setErro(problema);
    if (problema) return;
    setSalvando(true);
    await atualizarCliente(db, clienteId, dadosDoForm(form));
    router.back();
  }

  function confirmarExclusao() {
    alertar(
      'Excluir cliente',
      `Isso apaga "${form.nome}" e todo o histórico de sessões e leituras dele. Essa ação não pode ser desfeita.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            await excluirCliente(db, clienteId);
            router.dismissTo('/');
          },
        },
      ],
    );
  }

  if (!carregado) return <ThemedView style={styles.container} />;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <ThemedText type="subtitle">Editar cliente</ThemedText>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={[styles.headerBotao, { backgroundColor: theme.backgroundElement }]}
          >
            <MaterialSymbol name="close" size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <CamposCliente valor={form} onChange={setForm} />

          {erro ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {erro}
            </ThemedText>
          ) : null}

          <Pressable
            onPress={salvar}
            disabled={!form.nome.trim() || salvando}
            style={[
              styles.botao,
              { backgroundColor: theme.accent, opacity: !form.nome.trim() || salvando ? 0.5 : 1 },
            ]}
          >
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              Salvar alterações
            </ThemedText>
          </Pressable>

          <Pressable onPress={confirmarExclusao} style={styles.botaoExcluir} hitSlop={8}>
            <MaterialSymbol name="delete" size={18} color={theme.danger} />
            <ThemedText type="smallBold" style={{ color: theme.danger }}>
              Excluir cliente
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
  botaoExcluir: {
    flexDirection: 'row',
    gap: Spacing.one,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
});
