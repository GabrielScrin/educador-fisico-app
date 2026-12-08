import type { Session } from '@supabase/supabase-js';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { registroProfissional, type Profissional } from '@/lib/relatorios';
import { supabase } from '@/lib/supabase';

// Nome e registro (CREF ou CREFITO) que assinam os relatórios em PDF. Ficam nos metadados da conta Supabase (não no
// SQLite) para valerem em todos os aparelhos em que o profissional entrar.
export function profissionalDaSessao(session: Session | null): Profissional {
  const meta = (session?.user.user_metadata ?? {}) as { nome?: string; cref?: string };
  return { nome: meta.nome?.trim() || null, cref: meta.cref?.trim() || null };
}

export function EditorPerfilProfissional() {
  const theme = useTheme();
  const { session } = useAuth();
  const atual = profissionalDaSessao(session);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState(atual.nome ?? '');
  const [cref, setCref] = useState(atual.cref ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function alternar() {
    if (!aberto) {
      setNome(atual.nome ?? '');
      setCref(atual.cref ?? '');
      setErro(null);
    }
    setAberto(!aberto);
  }

  async function salvar() {
    setSalvando(true);
    setErro(null);
    const { error } = await supabase.auth.updateUser({ data: { nome: nome.trim(), cref: cref.trim() } });
    setSalvando(false);
    if (error) {
      setErro(`Não foi possível salvar: ${error.message}`);
      return;
    }
    setAberto(false);
  }

  const resumo = [atual.nome, registroProfissional(atual.cref)].filter(Boolean).join(' · ');
  const input = [styles.input, { backgroundColor: theme.backgroundSelected, color: theme.text }];

  return (
    <View>
      <Pressable
        onPress={alternar}
        style={({ pressed }) => [styles.linha, { backgroundColor: pressed ? theme.backgroundSelected : 'transparent' }]}
      >
        <View style={[styles.icone, { backgroundColor: theme.backgroundSelected }]}>
          <MaterialSymbol name="badge" size={18} color={theme.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <ThemedText type="smallBold">Nome e registro nos relatórios</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {resumo || 'Não preenchido: os PDFs saem sem assinatura'}
          </ThemedText>
        </View>
        <MaterialSymbol name={aberto ? 'expand_less' : 'edit'} size={18} color={theme.textMuted} />
      </Pressable>
      {aberto ? (
        <View style={styles.form}>
          <TextInput value={nome} onChangeText={setNome} placeholder="Nome profissional" placeholderTextColor={theme.textMuted} style={input} />
          <TextInput value={cref} onChangeText={setCref} placeholder="CREF ou CREFITO (ex.: CREFITO 12345-F)" placeholderTextColor={theme.textMuted} style={input} />
          {erro ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {erro}
            </ThemedText>
          ) : null}
          <Pressable
            onPress={salvar}
            disabled={salvando}
            style={[styles.botao, { backgroundColor: theme.accent, opacity: salvando ? 0.6 : 1 }]}
          >
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              {salvando ? 'Salvando...' : 'Salvar'}
            </ThemedText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.md },
  icone: { width: 32, height: 32, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  form: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, fontSize: 16 },
  botao: { minHeight: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
