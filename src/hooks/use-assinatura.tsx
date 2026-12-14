import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { LINK_PAGAMENTO } from '@/constants/assinatura';
import { useAuth } from '@/hooks/use-auth';
import { supabase } from '@/lib/supabase';

export type Acesso = { situacao: 'teste' | 'bonus' | 'assinante' | 'cortesia' | 'vencido' | 'livre'; ate: string | null };

export const COBRANCA_ATIVA = LINK_PAGAMENTO !== '';
const LIVRE: Acesso = { situacao: 'livre', ate: null };

type Estado = { acesso: Acesso | null; liberado: boolean; atualizar: () => Promise<void> };

const Contexto = createContext<Estado>({ acesso: null, liberado: true, atualizar: async () => {} });

export function AssinaturaProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const id = session?.user.id;
  const [lido, setLido] = useState<{ id: string; acesso: Acesso; liberado: boolean } | null>(null);

  // O app funciona sem internet: vale a última resposta guardada, com a data em que ela vence.
  const atualizar = useCallback(async () => {
    if (!id || !COBRANCA_ATIVA) return;
    const chave = `acesso:${id}`;
    const guardar = (acesso: Acesso) =>
      setLido({ id, acesso, liberado: !acesso.ate || Date.now() < Date.parse(acesso.ate) });
    const { data, error } = await supabase.rpc('meu_acesso');
    const linha = Array.isArray(data) ? data[0] : data;
    if (!error && linha) {
      guardar(linha as Acesso);
      await AsyncStorage.setItem(chave, JSON.stringify(linha));
      return;
    }
    const guardado = await AsyncStorage.getItem(chave);
    guardar(guardado ? (JSON.parse(guardado) as Acesso) : LIVRE);
  }, [id]);

  useEffect(() => {
    const falhou = (erro: unknown) => console.warn('Falha ao consultar a assinatura:', erro);
    Promise.resolve().then(atualizar).catch(falhou);
    // Quem volta da tela de pagamento ou deixa o app aberto de um dia para o outro.
    const escuta = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') atualizar().catch(falhou);
    });
    return () => escuta.remove();
  }, [atualizar]);

  const atual = lido && lido.id === id ? lido : null;
  const acesso = !COBRANCA_ATIVA ? LIVRE : (atual?.acesso ?? null);
  // Enquanto não se sabe (acesso null), não bloqueia.
  const liberado = !COBRANCA_ATIVA || !atual || atual.liberado;

  return <Contexto.Provider value={{ acesso, liberado, atualizar }}>{children}</Contexto.Provider>;
}

export function useAssinatura() {
  return useContext(Contexto);
}
