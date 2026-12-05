import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import type { Pergunta } from '@/constants/anamnese';
import { Radius, Spacing } from '@/constants/theme';
import type { RespostasAnamnese } from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';

// Uma pergunta da anamnese, no tipo de entrada certo. Opções são chips grandes (alvo de toque
// ≥ 48px): a anamnese costuma ser feita conversando com o cliente, não digitando.
export function PerguntaAnamnese({
  pergunta,
  respostas,
  onChange,
}: {
  pergunta: Pergunta;
  respostas: RespostasAnamnese;
  onChange: (id: string, valor: string | string[]) => void;
}) {
  const theme = useTheme();
  const valor = respostas[pergunta.id];
  const input = [styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }];

  return (
    <View style={styles.bloco}>
      <ThemedText type="smallBold">{pergunta.texto}</ThemedText>

      {pergunta.tipo === 'unica' ? (
        <View style={styles.chips}>
          {pergunta.opcoes.map((o) => (
            <Chip key={o} texto={o} ativo={valor === o} onPress={() => onChange(pergunta.id, valor === o ? '' : o)} />
          ))}
        </View>
      ) : null}

      {pergunta.tipo === 'multipla' ? (
        <View style={styles.chips}>
          {pergunta.opcoes.map((o) => {
            const lista = Array.isArray(valor) ? valor : [];
            const ativo = lista.includes(o);
            return (
              <Chip
                key={o}
                texto={o}
                ativo={ativo}
                onPress={() => {
                  // "Nenhum/Nenhuma" é exclusivo: marcar limpa o resto, e vice-versa.
                  const exclusivo = o.startsWith('Nenhum');
                  let nova = ativo ? lista.filter((x) => x !== o) : [...lista, o];
                  if (!ativo && exclusivo) nova = [o];
                  if (!ativo && !exclusivo) nova = nova.filter((x) => !x.startsWith('Nenhum'));
                  onChange(pergunta.id, nova);
                }}
              />
            );
          })}
        </View>
      ) : null}

      {pergunta.tipo === 'simnao' ? (
        <>
          <View style={styles.chips}>
            <Chip texto="Sim" ativo={valor === 'sim'} onPress={() => onChange(pergunta.id, valor === 'sim' ? '' : 'sim')} />
            <Chip texto="Não" ativo={valor === 'nao'} onPress={() => onChange(pergunta.id, valor === 'nao' ? '' : 'nao')} />
          </View>
          {pergunta.detalhe && valor === 'sim' ? (
            <TextInput
              value={typeof respostas[`${pergunta.id}_detalhe`] === 'string' ? (respostas[`${pergunta.id}_detalhe`] as string) : ''}
              onChangeText={(t) => onChange(`${pergunta.id}_detalhe`, t)}
              placeholder={pergunta.detalhe}
              placeholderTextColor={theme.textMuted}
              multiline
              style={[input, styles.multilinha]}
            />
          ) : null}
        </>
      ) : null}

      {pergunta.tipo === 'texto' ? (
        <TextInput
          value={typeof valor === 'string' ? valor : ''}
          onChangeText={(t) => onChange(pergunta.id, t)}
          placeholder={pergunta.placeholder ?? 'Escreva aqui'}
          placeholderTextColor={theme.textMuted}
          multiline
          style={[input, styles.multilinha]}
        />
      ) : null}

      {pergunta.tipo === 'numero' ? (
        <View style={styles.linhaNumero}>
          <TextInput
            value={typeof valor === 'string' ? valor : ''}
            onChangeText={(t) => onChange(pergunta.id, t.replace(/[^0-9.,]/g, ''))}
            keyboardType="decimal-pad"
            placeholder="—"
            placeholderTextColor={theme.textMuted}
            style={[input, styles.inputNumero]}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {pergunta.unidade}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

function Chip({ texto, ativo, onPress }: { texto: string; ativo: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: ativo ? theme.accent : theme.backgroundElement, borderColor: ativo ? theme.accent : theme.border },
      ]}
    >
      <ThemedText type="small" style={{ color: ativo ? theme.onAccent : theme.text, fontSize: 14 }}>
        {texto}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bloco: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
    justifyContent: 'center',
  },
  input: { borderRadius: Radius.md, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2, fontSize: 16 },
  multilinha: { minHeight: 72, textAlignVertical: 'top' },
  linhaNumero: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  inputNumero: { width: 120 },
});
