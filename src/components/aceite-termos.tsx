import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { MaterialSymbol } from '@/components/material-symbol';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { VERSAO_TERMOS } from '@/constants/legal';
import { useTheme } from '@/hooks/use-theme';

// O que vai para os metadados da conta quando a pessoa marca o aceite.
export function dadosDoAceite() {
  return { termos_versao: VERSAO_TERMOS, termos_aceitos_em: new Date().toISOString() };
}

// Caixa de aceite. O aluno entrega dados de saúde, então o texto dele pede o consentimento
// específico para isso (LGPD, art. 11).
export function AceiteTermos({ marcado, onMudar, aluno }: { marcado: boolean; onMudar: (v: boolean) => void; aluno?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.bloco}>
      <Pressable
        onPress={() => onMudar(!marcado)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: marcado }}
        style={styles.linha}
      >
        <MaterialSymbol
          name={marcado ? 'check_box' : 'check_box_outline_blank'}
          size={24}
          color={marcado ? theme.accent : theme.textMuted}
        />
        <ThemedText type="small" themeColor="textSecondary" style={styles.texto}>
          {aluno
            ? 'Li e aceito os termos de uso e a política de privacidade, e autorizo o tratamento dos meus dados de saúde pelo app e pelo profissional que me atende. Sou maior de 18 anos ou tenho a autorização do meu responsável.'
            : 'Li e aceito os termos de uso e a política de privacidade, e me comprometo a obter o consentimento dos alunos que eu cadastrar.'}
        </ThemedText>
      </Pressable>
      <LinksLegais />
    </View>
  );
}

export function LinksLegais() {
  const theme = useTheme();
  return (
    <View style={styles.links}>
      <Pressable onPress={() => router.push('/termos')} style={styles.link}>
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          Termos de uso
        </ThemedText>
      </Pressable>
      <Pressable onPress={() => router.push('/privacidade')} style={styles.link}>
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          Política de privacidade
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { gap: Spacing.one },
  linha: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two, paddingVertical: Spacing.one },
  texto: { flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three, justifyContent: 'center' },
  link: { paddingVertical: Spacing.two },
});
