// Aplica no Supabase do app as migrações pendentes e libera o endereço de redefinição de senha.
// Rodar na raiz do projeto: node --env-file=.env scripts/configurar-supabase.mjs
// Pode rodar de novo sem problema. A chave (SUPABASE_ACCESS_TOKEN) nunca é impressa.
import { readFileSync } from 'node:fs';

const PROJETO = 'apyfxpegxjfgznmfvqzq';
const MIGRACOES = ['20261211_excluir_conta.sql', '20261212_tipo_serie.sql'];
const REDIRECT = 'https://educador-fisico-app.vercel.app/redefinir-senha';

const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!token) {
  console.error('Falta SUPABASE_ACCESS_TOKEN (use --env-file=.env).');
  process.exit(1);
}

async function api(caminho, metodo = 'GET', corpo) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${PROJETO}${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) throw new Error(`${metodo} ${caminho}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

for (const nome of MIGRACOES) {
  await api('/database/query', 'POST', { query: readFileSync(`supabase/migrations/${nome}`, 'utf8') });
  console.log(`Migração aplicada: ${nome}`);
}

const auth = await api('/config/auth');
const liberados = (auth.uri_allow_list ?? '').split(',').filter(Boolean);
if (!liberados.includes(REDIRECT)) {
  await api('/config/auth', 'PATCH', { uri_allow_list: [...liberados, REDIRECT].join(',') });
}
console.log('Endereço de redefinição de senha liberado.');
console.log(`Site URL: ${auth.site_url}`);
console.log(`SMTP próprio: ${auth.smtp_host ? auth.smtp_host : 'NÃO configurado'}`);
