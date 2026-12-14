// Recebe os avisos da Hotmart (webhook 2.0) e grava a situação da assinatura em public.assinaturas.
// Publicada sem verificação de JWT: quem autentica é o "hottok" da conta Hotmart.
// Secrets: HOTMART_HOTTOK e HOTMART_PRODUTO (scripts/configurar-hotmart.mjs grava os dois).
//
// Quem deixa de pagar perde o acesso mesmo sem aviso nenhum: valido_ate vence e meu_acesso() bloqueia.
import { createClient } from 'npm:@supabase/supabase-js@2';

const HOTTOK = Deno.env.get('HOTMART_HOTTOK');
const PRODUTO = Deno.env.get('HOTMART_PRODUTO');
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dia = 86400000;

function falhar(erro: { message: string } | null) {
  if (erro) throw new Error(erro.message);
}

// Devolve uma frase curta com o que foi feito (fica registrada em hotmart_eventos).
async function tratar(evento: string, d: any): Promise<string> {
  // A conta Hotmart também vende cursos: só o produto do app libera o app.
  if (String(d.product?.id ?? '') !== PRODUTO) return 'outro produto';

  const assinante: string | undefined = d.subscription?.subscriber?.code ?? d.subscriber?.code;
  const email: string | undefined = d.buyer?.email ?? d.subscriber?.email;
  const sck: string | undefined = d.purchase?.origin?.sck ?? d.purchase?.sckPaymentLink;
  const proxima: number | undefined = d.purchase?.date_next_charge ?? d.date_next_charge;
  const transacao: string | undefined = d.purchase?.transaction;

  // Quem é: a conta que abriu o pagamento (sck), o código do assinante ou o e-mail da compra.
  let userId: string | null = sck && UUID.test(sck) ? sck : null;
  if (!userId && assinante) {
    const { data, error } = await db.from('assinaturas').select('user_id').eq('hotmart_assinante', assinante).maybeSingle();
    falhar(error);
    userId = data?.user_id ?? null;
  }
  if (!userId && email) {
    const { data, error } = await db.rpc('usuario_por_email', { p_email: email });
    falhar(error);
    userId = data ?? null;
  }
  if (!userId) return 'conta não encontrada';

  const { data: atual, error: erroLeitura } = await db.from('assinaturas').select('*').eq('user_id', userId).maybeSingle();
  falhar(erroLeitura);
  if (atual?.status === 'cortesia') return 'cortesia: nada muda';

  const agora = new Date().toISOString();
  const gravar = async (campos: Record<string, unknown>) => {
    const { error } = await db.from('assinaturas').upsert({ user_id: userId, atualizado_em: agora, ...campos });
    // 23503: a conta não existe mais. Repetir o aviso não resolveria.
    if (error && (error as any).code !== '23503') falhar(error);
  };

  if (evento === 'PURCHASE_APPROVED' || evento === 'PURCHASE_COMPLETE') {
    // Aviso repetido de uma compra já reembolsada não devolve o acesso.
    if (atual?.status === 'canceled' && atual.hotmart_transacao === transacao) return 'compra já cancelada';
    const base = d.purchase?.approved_date ?? d.purchase?.order_date ?? Date.now();
    await gravar({
      status: 'active',
      valido_ate: new Date(proxima ?? base + 31 * dia).toISOString(),
      cancela_no_fim: false,
      hotmart_assinante: assinante ?? atual?.hotmart_assinante ?? null,
      hotmart_transacao: transacao ?? null,
    });
    return 'liberado';
  }
  if (!atual) return 'sem assinatura para mudar';
  if (evento === 'PURCHASE_REFUNDED' || evento === 'PURCHASE_CHARGEBACK') {
    await gravar({ status: 'canceled', valido_ate: agora, hotmart_transacao: transacao ?? atual.hotmart_transacao });
    return 'bloqueado (reembolso ou contestação)';
  }
  if (evento === 'SUBSCRIPTION_CANCELLATION') {
    // Segue até o fim do período já pago.
    await gravar({ status: atual.status, cancela_no_fim: true });
    return 'cancelamento registrado';
  }
  return 'sem efeito';
}

Deno.serve(async (req) => {
  if (!HOTTOK || !PRODUTO) return new Response('não configurado', { status: 500 });
  if (req.headers.get('x-hotmart-hottok') !== HOTTOK) return new Response('não autorizado', { status: 401 });

  const corpo = await req.json().catch(() => null);
  if (!corpo?.event || !corpo.data) return new Response('corpo inválido', { status: 400 });
  const d = corpo.data;
  // Guarda só o necessário: nada de documento, endereço ou telefone do comprador.
  const resumo = {
    version: corpo.version,
    product: d.product,
    purchase: d.purchase,
    subscription: d.subscription,
    subscriber: d.subscriber && { code: d.subscriber.code, email: d.subscriber.email },
    email: d.buyer?.email,
    date_next_charge: d.date_next_charge,
  };

  let resultado: string;
  let status = 200;
  try {
    resultado = await tratar(corpo.event, d);
  } catch (erro) {
    console.error(corpo.event, erro);
    resultado = `erro: ${(erro as Error).message}`;
    status = 500; // a Hotmart tenta de novo
  }
  const { error } = await db.from('hotmart_eventos').insert({ evento: corpo.event, resultado, dados: resumo });
  if (error) console.error('Falha ao registrar o aviso:', error.message);
  return new Response(resultado, { status });
});
