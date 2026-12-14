// Recebe os avisos do Stripe e grava a situação da assinatura em public.assinaturas.
// Publicada sem verificação de JWT: quem autentica é a assinatura do Stripe no cabeçalho.
// Secrets: STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET (scripts/configurar-stripe.mjs grava os dois).
import { createClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@18';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);
const cripto = Stripe.createSubtleCryptoProvider();
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const data = (segundos: number) => new Date(segundos * 1000).toISOString();

// Sempre lê a assinatura atual no Stripe: os avisos podem chegar repetidos ou fora de ordem.
async function gravar(userId: string, idAssinatura: string) {
  const s: any = await stripe.subscriptions.retrieve(idAssinatura);
  const item = s.items.data[0];
  const fim = item.current_period_end ?? s.current_period_end;
  const inicio = item.current_period_start ?? s.current_period_start;
  const { data: atual, error: erroLeitura } = await db.from('assinaturas').select('status').eq('user_id', userId).maybeSingle();
  if (erroLeitura) throw new Error(erroLeitura.message);
  if (atual?.status === 'cortesia') return;
  const { error } = await db.from('assinaturas').upsert({
    user_id: userId,
    status: s.status,
    // Com a renovação recusada, o Stripe já abre o período novo: libera só mais 7 dias.
    valido_ate: data(s.status === 'past_due' ? inicio + 7 * 86400 : fim),
    cancela_no_fim: s.cancel_at_period_end || !!s.cancel_at,
    stripe_customer_id: typeof s.customer === 'string' ? s.customer : s.customer.id,
    stripe_subscription_id: s.id,
    atualizado_em: new Date().toISOString(),
  });
  // 23503: a conta não existe mais. Repetir o aviso não resolveria.
  if (error && error.code !== '23503') throw new Error(error.message);
}

Deno.serve(async (req) => {
  let evento: any;
  try {
    evento = await stripe.webhooks.constructEventAsync(
      await req.text(),
      req.headers.get('stripe-signature') ?? '',
      Deno.env.get('STRIPE_WEBHOOK_SECRET')!,
      undefined,
      cripto
    );
  } catch {
    return new Response('assinatura inválida', { status: 400 });
  }

  try {
    const objeto = evento.data.object;
    if (evento.type === 'checkout.session.completed' && objeto.mode === 'subscription' && objeto.client_reference_id) {
      await gravar(objeto.client_reference_id, objeto.subscription);
    } else if (evento.type.startsWith('customer.subscription.')) {
      const { data: linha, error } = await db.from('assinaturas').select('user_id').eq('stripe_subscription_id', objeto.id).maybeSingle();
      if (error) throw new Error(error.message);
      if (linha) await gravar(linha.user_id, objeto.id);
    }
  } catch (erro) {
    console.error(evento.type, erro);
    return new Response('erro ao gravar', { status: 500 }); // o Stripe tenta de novo
  }
  return new Response('ok');
});
