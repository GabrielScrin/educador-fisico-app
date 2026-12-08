import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { dadosDoAceite } from '@/components/aceite-termos';
import { supabase } from '@/lib/supabase';

// Conta de aluno = conta vinculada a um cliente por convite (supabase/migrations/20261206_aluno.sql).
export type Aluno = { clienteId: string; nome: string };

type AuthState = {
  session: Session | null;
  carregando: boolean;
  // null = profissional (ou ainda sem vínculo). Só vale depois de `carregando` ser false.
  aluno: Aluno | null;
  // Cria a conta (ou entra) e vincula ao cliente pelo código de convite. Devolve a mensagem de erro,
  // ou null se deu certo. Enquanto roda, a sessão fica escondida do resto do app: assim a tela de
  // entrada não é trocada pelo app do profissional antes de o vínculo existir.
  entrarComoAluno: (dados: { email: string; senha: string; codigo: string; criarConta: boolean }) => Promise<string | null>;
};

const AuthContext = createContext<AuthState>({
  session: null,
  carregando: true,
  aluno: null,
  entrarComoAluno: async () => 'Indisponível',
});

async function buscarAluno(): Promise<Aluno | null> {
  const { data, error } = await supabase.rpc('meu_cliente');
  if (error) throw new Error(error.message);
  const linha = Array.isArray(data) ? data[0] : data;
  return linha ? { clienteId: linha.id as string, nome: linha.nome as string } : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [vinculando, setVinculando] = useState(false);
  const vinculandoRef = useRef(false);

  const atualizarPapel = useCallback(async () => {
    try {
      setAluno(await buscarAluno());
    } catch (erro) {
      // Sem rede (o app do profissional funciona offline): segue como profissional.
      console.error('Falha ao consultar o papel da conta:', erro);
    }
  }, []);

  useEffect(() => {
    // Sem .catch() aqui, uma rejeição (ex.: leitura do AsyncStorage falhar) deixava
    // `carregando` travado em true pra sempre — tela em branco sem erro nenhum, achado
    // testando no device físico (ver PASSAGEM_DE_PLANTAO.md).
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        setSession(data.session);
        if (data.session) await atualizarPapel();
      })
      .catch((erro) => console.error('Falha ao carregar sessão salva:', erro))
      .finally(() => setCarregando(false));

    const { data: assinatura } = supabase.auth.onAuthStateChange((evento, novaSessao) => {
      setSession(novaSessao);
      if (!novaSessao) setAluno(null);
      // Fora do callback: chamar o Supabase aqui dentro trava o cliente de auth.
      else if (evento === 'SIGNED_IN' && !vinculandoRef.current) setTimeout(() => atualizarPapel(), 0);
    });

    return () => assinatura.subscription.unsubscribe();
  }, [atualizarPapel]);

  const entrarComoAluno = useCallback<AuthState['entrarComoAluno']>(
    async ({ email, senha, codigo, criarConta }) => {
      vinculandoRef.current = true;
      setVinculando(true);
      try {
        const credenciais = { email: email.trim(), password: senha };
        const { data, error } = criarConta
          ? await supabase.auth.signUp({ ...credenciais, options: { data: dadosDoAceite() } })
          : await supabase.auth.signInWithPassword(credenciais);
        if (error) return traduzirErro(error.message);
        // Projeto com confirmação de e-mail: a conta existe, mas ainda não há sessão.
        if (!data.session) {
          return 'Enviamos um link de confirmação para o seu e-mail. Confirme e volte aqui em "Já tenho conta", com o mesmo código.';
        }
        const { error: erroVinculo } = await supabase.rpc('vincular_aluno', { p_codigo: codigo });
        if (erroVinculo) {
          await supabase.auth.signOut();
          return erroVinculo.message;
        }
        await atualizarPapel();
        return null;
      } finally {
        vinculandoRef.current = false;
        setVinculando(false);
      }
    },
    [atualizarPapel],
  );

  return (
    <AuthContext.Provider
      value={{ session: vinculando ? null : session, carregando, aluno, entrarComoAluno }}
    >
      {children}
    </AuthContext.Provider>
  );
}

function traduzirErro(mensagem: string): string {
  if (mensagem.includes('User already registered')) return 'Já existe uma conta com esse e-mail. Use "Já tenho conta".';
  if (mensagem.includes('Invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (mensagem.includes('Password should be at least')) return 'Senha muito curta (mínimo 6 caracteres).';
  return mensagem;
}

export function useAuth() {
  return useContext(AuthContext);
}
