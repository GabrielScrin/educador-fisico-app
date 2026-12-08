// Liga o Resend como serviço de e-mail do Supabase do app e põe o e-mail de senha em português.
// Antes: conta no resend.com, domínio verificado e RESEND_API_KEY no .env.
// Rodar na raiz: env -u SUPABASE_ACCESS_TOKEN node --env-file=.env scripts/configurar-resend.mjs
// Nenhuma chave é impressa.

const PROJETO = 'apyfxpegxjfgznmfvqzq';
const NOME_REMETENTE = 'ARCO';

const { SUPABASE_ACCESS_TOKEN: token, RESEND_API_KEY: resend } = process.env;
if (!token || !resend) {
  console.error('Faltam SUPABASE_ACCESS_TOKEN e/ou RESEND_API_KEY (use --env-file=.env).');
  process.exit(1);
}

async function chamar(url, chave, metodo = 'GET', corpo) {
  const r = await fetch(url, {
    method: metodo,
    headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) throw new Error(`${metodo} ${url}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

// O remetente precisa ser de um domínio já verificado no Resend. Chave "só envio" não lista
// domínios, então a prova é um envio ao endereço de teste do Resend, que não chega a ninguém.
const DOMINIOS = ['app.arcoalianca.com.br', 'arcoalianca.com.br'];
let remetente;
const recusas = [];
for (const nome of DOMINIOS) {
  const de = `nao-responda@${nome}`;
  try {
    await chamar('https://api.resend.com/emails', resend, 'POST', {
      from: `${NOME_REMETENTE} <${de}>`,
      to: 'delivered@resend.dev',
      subject: 'Teste de domínio',
      text: 'Teste',
    });
    remetente = de;
    break;
  } catch (erro) {
    recusas.push(`${nome}: ${erro.message}`);
  }
}
if (!remetente) {
  console.error('Nenhum domínio da ARCO aceito pelo Resend ainda.', recusas);
  process.exit(1);
}

await chamar(`https://api.supabase.com/v1/projects/${PROJETO}/config/auth`, token, 'PATCH', {
  smtp_host: 'smtp.resend.com',
  smtp_port: '465',
  smtp_user: 'resend',
  smtp_pass: resend,
  smtp_admin_email: remetente,
  smtp_sender_name: NOME_REMETENTE,
  mailer_subjects_recovery: 'Crie uma nova senha',
  mailer_templates_recovery_content:
    '<h2>Nova senha</h2><p>Recebemos um pedido para trocar a senha da sua conta no app.</p>' +
    '<p><a href="{{ .ConfirmationURL }}">Criar nova senha</a></p>' +
    '<p>Se não foi você, ignore este e-mail.</p>',
});
console.log(`Resend configurado. Remetente: ${NOME_REMETENTE} <${remetente}>`);
