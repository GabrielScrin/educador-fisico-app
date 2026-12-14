// Liga a cobrança: banco, função do Stripe, produto, link de pagamento, aviso (webhook) e portal.
// Rodar na raiz: node --env-file=.env scripts/configurar-stripe.mjs [e-mails com cortesia...]
// Rodar este script já confirma a publicação da função em produção (--yes).
// Precisa de STRIPE_SECRET_KEY e SUPABASE_ACCESS_TOKEN no .env (nunca são impressas).
// Comece com a chave de teste (sk_test_...); para vender de verdade, rode de novo com a sk_live_.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const PROJETO = 'apyfxpegxjfgznmfvqzq';
const FUNCAO = `https://${PROJETO}.supabase.co/functions/v1/stripe-webhook`;
const APP = 'arco_move';
const EVENTOS = ['checkout.session.completed', 'customer.subscription.updated', 'customer.subscription.deleted'];

const { STRIPE_SECRET_KEY: chave, SUPABASE_ACCESS_TOKEN: token } = process.env;
if (!chave || !token) throw new Error('Faltam STRIPE_SECRET_KEY e/ou SUPABASE_ACCESS_TOKEN no .env.');
const cortesias = process.argv.slice(2).map((e) => e.toLowerCase());
if (cortesias.some((e) => !/^[a-z0-9._%+-]+@[a-z0-9.-]+$/.test(e))) throw new Error('E-mail de cortesia inválido.');

async function pedir(url, metodo, cabecalhos, corpo) {
  const r = await fetch(url, { method: metodo, headers: cabecalhos, body: corpo });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${metodo} ${new URL(url).pathname}: ${r.status} ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : null;
}
const stripe = (caminho, campos, metodo = campos ? 'POST' : 'GET') =>
  pedir(
    `https://api.stripe.com/v1/${caminho}`,
    metodo,
    { Authorization: `Bearer ${chave}`, ...(campos && { 'Content-Type': 'application/x-www-form-urlencoded' }) },
    campos && new URLSearchParams(campos)
  );
const supabase = (caminho, corpo) =>
  pedir(
    `https://api.supabase.com/v1/projects/${PROJETO}${caminho}`,
    'POST',
    { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    JSON.stringify(corpo)
  );
const sql = (query) => supabase('/database/query', { query });

await sql(readFileSync('supabase/migrations/20261214_assinaturas.sql', 'utf8'));
console.log('Banco atualizado.');
if (cortesias.length) {
  const lista = cortesias.map((e) => `'${e}'`).join(',');
  const linhas = await sql(
    `insert into public.assinaturas (user_id, status) select id, 'cortesia' from auth.users where lower(email) in (${lista})
     on conflict (user_id) do update set status = 'cortesia' returning user_id`
  );
  console.log(`Cortesia: ${linhas.length} de ${cortesias.length} contas encontradas.`);
}

let preco = (await stripe('prices?lookup_keys[]=arco_move_mensal&active=true')).data[0];
preco ??= await stripe('prices', {
  currency: 'brl',
  unit_amount: '2990',
  'recurring[interval]': 'month',
  lookup_key: 'arco_move_mensal',
  'product_data[name]': 'ARCO Move',
});

let link = (await stripe('payment_links?active=true&limit=100')).data.find((l) => l.metadata.app === APP);
link ??= await stripe('payment_links', {
  'line_items[0][price]': preco.id,
  'line_items[0][quantity]': '1',
  'metadata[app]': APP,
});

let portal = (await stripe('billing_portal/configurations?limit=100')).data.find((c) => c.metadata.app === APP);
portal ??= await stripe('billing_portal/configurations', {
  'metadata[app]': APP,
  'login_page[enabled]': 'true',
  'features[subscription_cancel][enabled]': 'true',
  'features[subscription_cancel][mode]': 'at_period_end',
  'features[payment_method_update][enabled]': 'true',
  'features[invoice_history][enabled]': 'true',
});

execSync(`npx --yes supabase functions deploy stripe-webhook --project-ref ${PROJETO} --no-verify-jwt --use-api --yes`, {
  stdio: 'inherit',
});

// O segredo do aviso só é mostrado na criação: recria para poder gravá-lo.
for (const antigo of (await stripe('webhook_endpoints?limit=100')).data.filter((w) => w.url === FUNCAO)) {
  await stripe(`webhook_endpoints/${antigo.id}`, undefined, 'DELETE');
}
const aviso = await stripe('webhook_endpoints', [['url', FUNCAO], ...EVENTOS.map((e) => ['enabled_events[]', e])]);
await supabase('/secrets', [
  { name: 'STRIPE_SECRET_KEY', value: chave },
  { name: 'STRIPE_WEBHOOK_SECRET', value: aviso.secret },
]);

const arquivo = 'src/constants/assinatura.ts';
writeFileSync(
  arquivo,
  readFileSync(arquivo, 'utf8')
    .replace(/LINK_PAGAMENTO: string = '.*';/, `LINK_PAGAMENTO: string = '${link.url}';`)
    .replace(/LINK_GERENCIAR: string = '.*';/, `LINK_GERENCIAR: string = '${portal.login_page.url ?? ''}';`)
);
console.log(`Pronto (${chave.startsWith('sk_live_') ? 'VALENDO' : 'modo de teste'}). Link: ${link.url}`);
console.log('Falta publicar o app (commit e push) e gerar a versão de Android.');
