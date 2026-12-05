import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { formatarDataCurta, lerDataBr } from '@/constants/avaliacao';
import { Radius, Spacing } from '@/constants/theme';
import type { Cliente, DadosCliente, Sexo } from '@/db/queries';
import { useTheme } from '@/hooks/use-theme';

// Estado de edição do formulário de cliente — tudo texto, convertido só ao salvar.
export type FormCliente = {
  nome: string;
  contato: string;
  nascimento: string; // DD/MM/AAAA
  sexo: Sexo | null;
  altura: string;
  objetivo: string;
  frequencia: string;
};

export const FORM_CLIENTE_VAZIO: FormCliente = {
  nome: '',
  contato: '',
  nascimento: '',
  sexo: null,
  altura: '',
  objetivo: '',
  frequencia: '',
};

export function formDeCliente(c: Cliente): FormCliente {
  return {
    nome: c.nome,
    contato: c.contato ?? '',
    nascimento: c.nascimento ? formatarDataCurta(c.nascimento) : '',
    sexo: c.sexo,
    altura: c.altura_cm != null ? String(c.altura_cm).replace('.', ',') : '',
    objetivo: c.objetivo ?? '',
    frequencia: c.frequencia_semanal != null ? String(c.frequencia_semanal) : '',
  };
}

export function lerNumero(texto: string): number | null {
  const t = texto.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

// Erro de validação para mostrar, ou null se dá para salvar.
export function validarFormCliente(f: FormCliente): string | null {
  if (!f.nome.trim()) return 'Informe o nome.';
  if (f.nascimento.trim() && !lerDataBr(f.nascimento)) return 'Data de nascimento inválida. Use DD/MM/AAAA.';
  if (f.altura.trim() && lerNumero(f.altura) === null) return 'Altura inválida.';
  if (f.frequencia.trim() && lerNumero(f.frequencia) === null) return 'Frequência inválida.';
  return null;
}

export function dadosDoForm(f: FormCliente): DadosCliente {
  const freq = lerNumero(f.frequencia);
  return {
    nome: f.nome,
    contato: f.contato || null,
    nascimento: lerDataBr(f.nascimento),
    sexo: f.sexo,
    altura_cm: lerNumero(f.altura),
    objetivo: f.objetivo || null,
    frequencia_semanal: freq === null ? null : Math.round(freq),
  };
}

// Máscara simples DD/MM/AAAA enquanto digita.
function mascaraData(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

export function CamposCliente({
  valor,
  onChange,
  autoFocusNome,
}: {
  valor: FormCliente;
  onChange: (f: FormCliente) => void;
  autoFocusNome?: boolean;
}) {
  const theme = useTheme();
  const input = [styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }];
  const set = (parcial: Partial<FormCliente>) => onChange({ ...valor, ...parcial });

  return (
    <View style={styles.grupo}>
      <Campo rotulo="Nome">
        <TextInput
          value={valor.nome}
          onChangeText={(nome) => set({ nome })}
          placeholder="Nome do cliente"
          placeholderTextColor={theme.textMuted}
          autoFocus={autoFocusNome}
          style={input}
        />
      </Campo>
      <Campo rotulo="Contato (opcional)">
        <TextInput
          value={valor.contato}
          onChangeText={(contato) => set({ contato })}
          placeholder="WhatsApp, e-mail..."
          placeholderTextColor={theme.textMuted}
          style={input}
        />
      </Campo>

      <View style={styles.linha}>
        <Campo rotulo="Nascimento" flex>
          <TextInput
            value={valor.nascimento}
            onChangeText={(t) => set({ nascimento: mascaraData(t) })}
            placeholder="DD/MM/AAAA"
            placeholderTextColor={theme.textMuted}
            keyboardType="number-pad"
            style={input}
          />
        </Campo>
        <Campo rotulo="Altura (cm)" flex>
          <TextInput
            value={valor.altura}
            onChangeText={(altura) => set({ altura })}
            placeholder="168"
            placeholderTextColor={theme.textMuted}
            keyboardType="decimal-pad"
            style={input}
          />
        </Campo>
      </View>

      <Campo rotulo="Sexo (usado no cálculo de % de gordura)">
        <View style={styles.linha}>
          {(['F', 'M'] as const).map((s) => {
            const ativo = valor.sexo === s;
            return (
              <Pressable
                key={s}
                onPress={() => set({ sexo: ativo ? null : s })}
                style={[
                  styles.chip,
                  { backgroundColor: ativo ? theme.accent : theme.backgroundElement },
                ]}
              >
                <ThemedText type="smallBold" style={{ color: ativo ? theme.onAccent : theme.textSecondary }}>
                  {s === 'F' ? 'Feminino' : 'Masculino'}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </Campo>

      <View style={styles.linha}>
        <Campo rotulo="Objetivo" flex={2}>
          <TextInput
            value={valor.objetivo}
            onChangeText={(objetivo) => set({ objetivo })}
            placeholder="Hipertrofia, saúde..."
            placeholderTextColor={theme.textMuted}
            style={input}
          />
        </Campo>
        <Campo rotulo="Treinos/semana" flex>
          <TextInput
            value={valor.frequencia}
            onChangeText={(frequencia) => set({ frequencia })}
            placeholder="3"
            placeholderTextColor={theme.textMuted}
            keyboardType="number-pad"
            style={input}
          />
        </Campo>
      </View>
    </View>
  );
}

function Campo({ rotulo, children, flex }: { rotulo: string; children: React.ReactNode; flex?: boolean | number }) {
  return (
    <View style={[styles.campo, flex ? { flex: typeof flex === 'number' ? flex : 1 } : null]}>
      <ThemedText type="label" themeColor="textMuted">
        {rotulo}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  grupo: { gap: Spacing.three },
  linha: { flexDirection: 'row', gap: Spacing.two },
  campo: { gap: Spacing.one },
  input: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    fontSize: 16,
  },
  chip: {
    flex: 1,
    minHeight: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
