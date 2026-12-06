import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/hooks/use-auth';
import { sincronizarTudo } from '@/lib/sync';

type EstadoSync = 'ocioso' | 'sincronizando' | 'erro';

type SyncState = {
  estado: EstadoSync;
  ultimaSincronizacao: Date | null;
  erro: string | null;
  conflitos: number;
  sincronizarAgora: () => void;
};

const SyncContext = createContext<SyncState>({
  estado: 'ocioso',
  ultimaSincronizacao: null,
  erro: null,
  conflitos: 0,
  sincronizarAgora: () => {},
});

// Dispara sincronização automaticamente ao logar e sempre que o app volta pro primeiro plano —
// além de expor sincronizarAgora() pro botão manual em Ajustes. Nunca mostra "sincronizado" sem
// ter sincronizado de verdade: estado reflete a última chamada real, sucesso ou erro.
export function SyncProvider({ children }: { children: ReactNode }) {
  const { session: sessaoAuth, aluno } = useAuth();
  // Conta de aluno não tem dados locais nem sincroniza (usa o Supabase direto, ver src/app/aluno).
  const session = aluno ? null : sessaoAuth;
  const db = useSQLiteContext();
  const [estado, setEstado] = useState<EstadoSync>('ocioso');
  const [ultimaSincronizacao, setUltimaSincronizacao] = useState<Date | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [conflitos, setConflitos] = useState(0);
  const emAndamento = useRef(false);

  const sincronizarAgora = useCallback(() => {
    if (!session || emAndamento.current) return;
    emAndamento.current = true;
    setEstado('sincronizando');
    setErro(null);
    sincronizarTudo(db)
      .then((resultado) => {
        setUltimaSincronizacao(new Date());
        setConflitos(resultado.conflitos);
        setEstado('ocioso');
      })
      .catch((e: Error) => {
        setErro(e.message);
        setEstado('erro');
      })
      .finally(() => {
        emAndamento.current = false;
      });
  }, [session, db]);

  useEffect(() => {
    if (session) sincronizarAgora();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  useEffect(() => {
    const assinatura = AppState.addEventListener('change', (proximoEstado) => {
      if (proximoEstado === 'active' && session) sincronizarAgora();
    });
    return () => assinatura.remove();
  }, [session, sincronizarAgora]);

  return (
    <SyncContext.Provider value={{ estado, ultimaSincronizacao, erro, conflitos, sincronizarAgora }}>
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  return useContext(SyncContext);
}
