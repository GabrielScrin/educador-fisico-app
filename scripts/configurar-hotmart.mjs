// Liga a cobrança pela Hotmart: banco, função que recebe os avisos, secrets e o link no app.
// Rodar na raiz: node --env-file=.env scripts/configurar-hotmart.mjs <link de pagamento> <id do produto> [e-mails com cortesia...]
// Precisa de HOTMART_HOTTOK e SUPABASE_ACCESS_TOKEN no .env (nunca são impressos).
// Rodar este script já confirma a publicação da função em produção (--yes).
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const PROJETO = 'apyfxpegxjfgznmfvqzq';
const [link, produto, ...emails] = process.argv.slice(2);
const { HOTMART_HOTTOK: hottok, SUPABASE_ACCESS_TOKEN: token } = process.env;

if (!/^https:\/\/pay\.hotmart\.com\/[A-Za-z0-9?=&_%.-]+$/.test(link ?? '')) throw new Error('Informe o link de pagamento (https://pay.hotmart.com/...).');
if (!/^\d+$/.test(produto ?? '')) throw new Error('Informe o ID do produto (só números).');
if (!hottok || !token) throw new Error('Faltam HOTMART_HOTTOK e/ou SUPABASE_ACCESS_TOKEN no .env.');
const cortesias = emails.map((e) => e.toLowerCase());
if (cortesias.some((e) => !/^[a-z0-9._%+-]+@[a-z0-9.-]+$/.test(e))) throw new Error('E-mail de cortesia inválido.');

async function api(caminho, corpo) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${PROJETO}${caminho}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${caminho}: ${r.status} ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : null;
}
const sql = (query) => api('/database/query', { query });

for (const nome of ['20261214_assinaturas.sql', '20261215_hotmart.sql']) {
  await sql(readFileSync(`supabase/migrations/${nome}`, 'utf8'));
}
console.log('Banco atualizado.');
if (cortesias.length) {
  const lista = cortesias.map((e) => `'${e}'`).join(',');
  const linhas = await sql(
    `insert into public.assinaturas (user_id, status) select id, 'cortesia' from auth.users where lower(email) in (${lista})
     on conflict (user_id) do update set status = 'cortesia' returning user_id`
  );
  console.log(`Cortesia: ${linhas.length} de ${cortesias.length} contas encontradas.`);
}

await api('/secrets', [
  { name: 'HOTMART_HOTTOK', value: hottok },
  { name: 'HOTMART_PRODUTO', value: produto },
]);
execSync(`npx --yes supabase functions deploy hotmart-webhook --project-ref ${PROJETO} --no-verify-jwt --use-api --yes`, {
  stdio: 'inherit',
});

const arquivo = 'src/constants/assinatura.ts';
writeFileSync(
  arquivo,
  readFileSync(arquivo, 'utf8')
    .replace(/LINK_PAGAMENTO: string = '.*';/, () => `LINK_PAGAMENTO: string = '${link}';`)
    .replace(/LINK_GERENCIAR: string = '.*';/, `LINK_GERENCIAR: string = 'https://consumer.hotmart.com';`)
);
console.log(`Pronto. Cadastre na Hotmart o endereço: https://${PROJETO}.supabase.co/functions/v1/hotmart-webhook`);
console.log('Falta publicar o app (commit e push) e gerar a versão de Android.');
