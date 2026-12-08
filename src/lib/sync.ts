import type { SQLiteDatabase } from 'expo-sqlite';

import { supabase } from '@/lib/supabase';

export type ResultadoSincronizacao = {
  enviados: number;
  recebidos: number;
  conflitos: number;
};

type LinhaPendente = { uuid: string; atualizado_em: string; sincronizado_em: string | null };

// Sincronização simples, em uma direção por vez: empurra o que mudou localmente desde o
// último sync (por uuid, upsert), depois traz o que existe na nuvem e ainda não existe neste
// aparelho. SQLite local continua sendo a fonte primária — isto é backup/multi-dispositivo, não
// substitui o offline-first do app (ver PRODUTO.md).
//
// Continua sendo last-write-wins (o último push sempre sobrescreve) — decisão deliberada, não um
// merge de campo a campo. O que mudou: antes de sobrescrever, cada push agora confere se a linha
// remota foi alterada por outro aparelho depois do último sync deste aparelho (comparando
// atualizado_em remoto contra sincronizado_em local). Se sim, é um conflito real — a escrita local
// vai apagar uma versão que este aparelho nunca chegou a ver. O push segue acontecendo (LWW), mas
// o conflito é contado e mostrado na aba Ajustes, nunca silencioso.
export async function sincronizarTudo(db: SQLiteDatabase): Promise<ResultadoSincronizacao> {
  let enviados = 0;
  let recebidos = 0;
  let conflitos = 0;

  // Exclusões primeiro, pra o pull logo abaixo não trazer de volta o que foi apagado aqui.
  await enviarExclusoes(db);

  const clientes = await enviarClientes(db);
  const sessoes = await enviarSessoes(db);
  const leituras = await enviarLeituras(db);
  const anamneses = await enviarPorCliente(db, 'anamneses');
  const avaliacoes = await enviarPorCliente(db, 'avaliacoes');
  const treinos = await enviarPorCliente(db, 'treinos');
  const prontidoes = await enviarPorCliente(db, 'prontidoes');
  const series = await enviarPorCliente(db, 'series_executadas');
  const porCliente = [anamneses, avaliacoes, treinos, prontidoes, series];
  enviados = clientes.enviados + sessoes.enviados + leituras.enviados + porCliente.reduce((a, r) => a + r.enviados, 0);
  conflitos = clientes.conflitos + sessoes.conflitos + leituras.conflitos + porCliente.reduce((a, r) => a + r.conflitos, 0);

  recebidos += await receberClientes(db);
  recebidos += await receberSessoes(db);
  recebidos += await receberLeituras(db);
  recebidos += await receberPorCliente(db, 'anamneses');
  recebidos += await receberPorCliente(db, 'avaliacoes');
  recebidos += await receberPorCliente(db, 'treinos');
  recebidos += await receberPorCliente(db, 'prontidoes');
  recebidos += await receberPorCliente(db, 'series_executadas');

  await removerExcluidosRemotamente(db);

  return { enviados, recebidos, conflitos };
}

const TABELAS_SYNC = ['clientes', 'sessoes', 'leituras', 'anamneses', 'avaliacoes', 'treinos', 'prontidoes', 'series_executadas'] as const;

// Apaga na nuvem o que foi apagado aqui (anotado pelos gatilhos da migração 5). A nuvem apaga
// em cascata, mas cada uuid é enviado mesmo assim — apagar o que já não existe é inofensivo.
async function enviarExclusoes(db: SQLiteDatabase): Promise<void> {
  for (const tabela of TABELAS_SYNC) {
    const linhas = await db.getAllAsync<{ uuid: string }>(`SELECT uuid FROM exclusoes WHERE tabela = ?`, [tabela]);
    if (linhas.length === 0) continue;
    const ids = linhas.map((l) => l.uuid);
    const { error } = await supabase.from(tabela).delete().in('id', ids);
    if (error) throw new Error(`Falha ao excluir em ${tabela}: ${error.message}`);
    for (const id of ids) await db.runAsync(`DELETE FROM exclusoes WHERE tabela = ? AND uuid = ?`, [tabela, id]);
  }
}

// Lado inverso: outro aparelho apagou uma linha que este aparelho já tinha sincronizado. Se a
// linha não tem edição pendente e sumiu da nuvem, apaga aqui também. Só roda com sessão ativa —
// sem login a consulta volta vazia sem erro e apagaria tudo.
async function removerExcluidosRemotamente(db: SQLiteDatabase): Promise<void> {
  const { data: sessao } = await supabase.auth.getSession();
  if (!sessao.session) return;
  for (const tabela of TABELAS_SYNC) {
    const { data, error } = await supabase.from(tabela).select('id');
    if (error) throw new Error(`Falha ao buscar ${tabela}: ${error.message}`);
    const remotos = new Set((data ?? []).map((r) => r.id as string));
    const locais = await db.getAllAsync<{ uuid: string; atualizado_em: string; sincronizado_em: string }>(
      `SELECT uuid, atualizado_em, sincronizado_em FROM ${tabela} WHERE uuid IS NOT NULL AND sincronizado_em IS NOT NULL`,
    );
    for (const local of locais) {
      if (remotos.has(local.uuid) || pendenteLocal(local)) continue;
      await db.runAsync(`DELETE FROM ${tabela} WHERE uuid = ?`, [local.uuid]);
      // O gatilho anotou a exclusão como se fosse local; ela já aconteceu na nuvem.
      await db.runAsync(`DELETE FROM exclusoes WHERE tabela = ? AND uuid = ?`, [tabela, local.uuid]);
    }
  }
}

// Compara, para cada linha pendente de envio, a última vez que ESTE aparelho sincronizou essa
// linha (sincronizado_em) contra o atualizado_em que está na nuvem agora. Se a nuvem tem uma
// versão mais nova que este aparelho nunca viu — e essa versão não é a que este próprio aparelho
// vai enviar agora —, outro aparelho editou a mesma linha nesse intervalo: é um conflito.
async function contarConflitos(
  tabela: 'clientes' | 'sessoes' | 'leituras' | TabelaPorCliente,
  pendentes: LinhaPendente[],
): Promise<number> {
  if (pendentes.length === 0) return 0;
  const { data, error } = await supabase
    .from(tabela)
    .select('id, atualizado_em')
    .in(
      'id',
      pendentes.map((p) => p.uuid),
    );
  if (error) throw new Error(`Falha ao verificar conflitos em ${tabela}: ${error.message}`);
  const atualizadoEmRemoto = new Map((data ?? []).map((r) => [r.id as string, r.atualizado_em as string]));
  let conflitos = 0;
  for (const linha of pendentes) {
    const remoto = atualizadoEmRemoto.get(linha.uuid);
    // Datas, não texto: o Postgres devolve "+00:00" e o app grava "Z".
    if (
      remoto &&
      linha.sincronizado_em &&
      maisNovo(remoto, linha.sincronizado_em) &&
      Date.parse(remoto) !== Date.parse(linha.atualizado_em)
    ) {
      conflitos++;
    }
  }
  return conflitos;
}

async function enviarClientes(db: SQLiteDatabase): Promise<{ enviados: number; conflitos: number }> {
  const pendentes = await db.getAllAsync<{
    uuid: string;
    nome: string;
    contato: string | null;
    nascimento: string | null;
    sexo: string | null;
    altura_cm: number | null;
    objetivo: string | null;
    frequencia_semanal: number | null;
    criado_em: string;
    atualizado_em: string;
    sincronizado_em: string | null;
  }>(
    `SELECT uuid, nome, contato, nascimento, sexo, altura_cm, objetivo, frequencia_semanal, criado_em, atualizado_em, sincronizado_em FROM clientes
     WHERE sincronizado_em IS NULL OR sincronizado_em < atualizado_em`,
  );
  const conflitos = await contarConflitos('clientes', pendentes);
  for (const linha of pendentes) {
    const { error } = await supabase.from('clientes').upsert(
      {
        id: linha.uuid,
        nome: linha.nome,
        contato: linha.contato,
        nascimento: linha.nascimento,
        sexo: linha.sexo,
        altura_cm: linha.altura_cm,
        objetivo: linha.objetivo,
        frequencia_semanal: linha.frequencia_semanal,
        criado_em: linha.criado_em,
        atualizado_em: linha.atualizado_em,
      },
      { onConflict: 'id' },
    );
    if (error) throw new Error(`Falha ao enviar cliente: ${error.message}`);
    await db.runAsync(`UPDATE clientes SET sincronizado_em = ? WHERE uuid = ?`, [
      linha.atualizado_em,
      linha.uuid,
    ]);
  }
  return { enviados: pendentes.length, conflitos };
}

async function enviarSessoes(db: SQLiteDatabase): Promise<{ enviados: number; conflitos: number }> {
  const pendentes = await db.getAllAsync<{
    uuid: string;
    cliente_uuid: string;
    iniciada_em: string;
    finalizada_em: string | null;
    nota: string | null;
    atualizado_em: string;
    sincronizado_em: string | null;
  }>(
    `SELECT s.uuid, c.uuid AS cliente_uuid, s.iniciada_em, s.finalizada_em, s.nota, s.atualizado_em, s.sincronizado_em
     FROM sessoes s
     JOIN clientes c ON c.id = s.cliente_id
     WHERE s.sincronizado_em IS NULL OR s.sincronizado_em < s.atualizado_em`,
  );
  const conflitos = await contarConflitos('sessoes', pendentes);
  for (const linha of pendentes) {
    const { error } = await supabase.from('sessoes').upsert(
      {
        id: linha.uuid,
        cliente_id: linha.cliente_uuid,
        iniciada_em: linha.iniciada_em,
        finalizada_em: linha.finalizada_em,
        nota: linha.nota,
        atualizado_em: linha.atualizado_em,
      },
      { onConflict: 'id' },
    );
    if (error) throw new Error(`Falha ao enviar sessão: ${error.message}`);
    await db.runAsync(`UPDATE sessoes SET sincronizado_em = ? WHERE uuid = ?`, [
      linha.atualizado_em,
      linha.uuid,
    ]);
  }
  return { enviados: pendentes.length, conflitos };
}

async function enviarLeituras(db: SQLiteDatabase): Promise<{ enviados: number; conflitos: number }> {
  const pendentes = await db.getAllAsync<{
    uuid: string;
    sessao_uuid: string;
    tipo: string;
    valor: number;
    registrada_em: string;
    atualizado_em: string;
    sincronizado_em: string | null;
  }>(
    `SELECT l.uuid, s.uuid AS sessao_uuid, l.tipo, l.valor, l.registrada_em, l.atualizado_em, l.sincronizado_em
     FROM leituras l
     JOIN sessoes s ON s.id = l.sessao_id
     WHERE l.sincronizado_em IS NULL OR l.sincronizado_em < l.atualizado_em`,
  );
  const conflitos = await contarConflitos('leituras', pendentes);
  for (const linha of pendentes) {
    const { error } = await supabase.from('leituras').upsert(
      {
        id: linha.uuid,
        sessao_id: linha.sessao_uuid,
        tipo: linha.tipo,
        valor: linha.valor,
        registrada_em: linha.registrada_em,
        atualizado_em: linha.atualizado_em,
      },
      { onConflict: 'id' },
    );
    if (error) throw new Error(`Falha ao enviar leitura: ${error.message}`);
    await db.runAsync(`UPDATE leituras SET sincronizado_em = ? WHERE uuid = ?`, [
      linha.atualizado_em,
      linha.uuid,
    ]);
  }
  return { enviados: pendentes.length, conflitos };
}

async function receberClientes(db: SQLiteDatabase): Promise<number> {
  const { data, error } = await supabase.from('clientes').select('*');
  if (error) throw new Error(`Falha ao buscar clientes: ${error.message}`);
  let recebidos = 0;
  for (const remoto of data ?? []) {
    const local = await db.getFirstAsync<{ id: number; atualizado_em: string; sincronizado_em: string | null }>(
      `SELECT id, atualizado_em, sincronizado_em FROM clientes WHERE uuid = ?`,
      [remoto.id],
    );
    const campos = [
      remoto.nome,
      remoto.contato,
      remoto.nascimento ?? null,
      remoto.sexo ?? null,
      remoto.altura_cm ?? null,
      remoto.objetivo ?? null,
      remoto.frequencia_semanal ?? null,
    ];
    if (local) {
      // Atualiza com a versão da nuvem só se ela é mais nova e não há edição local pendente
      // (a pendente sobe no próximo push, last-write-wins como o resto do sync).
      if (!pendenteLocal(local) && maisNovo(remoto.atualizado_em, local.atualizado_em)) {
        await db.runAsync(
          `UPDATE clientes SET nome = ?, contato = ?, nascimento = ?, sexo = ?, altura_cm = ?, objetivo = ?,
             frequencia_semanal = ?, atualizado_em = ?, sincronizado_em = ? WHERE id = ?`,
          [...campos, remoto.atualizado_em, remoto.atualizado_em, local.id],
        );
        recebidos++;
      }
      continue;
    }
    await db.runAsync(
      `INSERT INTO clientes (nome, contato, nascimento, sexo, altura_cm, objetivo, frequencia_semanal, criado_em, uuid, atualizado_em, sincronizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...campos, remoto.criado_em, remoto.id, remoto.atualizado_em, remoto.atualizado_em],
    );
    recebidos++;
  }
  return recebidos;
}

async function receberSessoes(db: SQLiteDatabase): Promise<number> {
  const { data, error } = await supabase.from('sessoes').select('*');
  if (error) throw new Error(`Falha ao buscar sessões: ${error.message}`);
  let recebidos = 0;
  for (const remoto of data ?? []) {
    const local = await db.getFirstAsync<{ id: number }>(`SELECT id FROM sessoes WHERE uuid = ?`, [
      remoto.id,
    ]);
    if (local) continue;
    const cliente = await db.getFirstAsync<{ id: number }>(`SELECT id FROM clientes WHERE uuid = ?`, [
      remoto.cliente_id,
    ]);
    if (!cliente) continue; // cliente ainda não chegou neste device — pega no próximo sync
    await db.runAsync(
      `INSERT INTO sessoes (cliente_id, iniciada_em, finalizada_em, nota, uuid, atualizado_em, sincronizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        cliente.id,
        remoto.iniciada_em,
        remoto.finalizada_em,
        remoto.nota,
        remoto.id,
        remoto.atualizado_em,
        remoto.atualizado_em,
      ],
    );
    recebidos++;
  }
  return recebidos;
}

async function receberLeituras(db: SQLiteDatabase): Promise<number> {
  const { data, error } = await supabase.from('leituras').select('*');
  if (error) throw new Error(`Falha ao buscar leituras: ${error.message}`);
  let recebidos = 0;
  for (const remoto of data ?? []) {
    const local = await db.getFirstAsync<{ id: number }>(`SELECT id FROM leituras WHERE uuid = ?`, [
      remoto.id,
    ]);
    if (local) continue;
    const sessao = await db.getFirstAsync<{ id: number }>(`SELECT id FROM sessoes WHERE uuid = ?`, [
      remoto.sessao_id,
    ]);
    if (!sessao) continue;
    await db.runAsync(
      `INSERT INTO leituras (sessao_id, tipo, valor, registrada_em, uuid, atualizado_em, sincronizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [sessao.id, remoto.tipo, remoto.valor, remoto.registrada_em, remoto.id, remoto.atualizado_em, remoto.atualizado_em],
    );
    recebidos++;
  }
  return recebidos;
}

// ---------------------------------------------------------------------------------------------
// Tabelas presas a um cliente com conteúdo em JSON (ARCO etapas 01 e 02). Diferente das tabelas
// antigas, o pull também ATUALIZA linhas existentes quando a nuvem tem versão mais nova e não há
// edição local pendente — necessário porque o aluno vai responder a anamnese no próprio celular,
// e o aparelho do profissional precisa receber essas respostas.

type TabelaPorCliente = 'anamneses' | 'avaliacoes' | 'treinos' | 'prontidoes' | 'series_executadas';

// Compara como data, não como texto: o Postgres devolve "…+00:00" (e corta milissegundos
// zerados) e o app grava "…Z" — a comparação de strings entre os dois formatos pode errar.
function maisNovo(a: string, b: string): boolean {
  return Date.parse(a) > Date.parse(b);
}

function pendenteLocal(linha: { atualizado_em: string; sincronizado_em: string | null }): boolean {
  return linha.sincronizado_em === null || Date.parse(linha.sincronizado_em) < Date.parse(linha.atualizado_em);
}

// Colunas de conteúdo de cada tabela (as de controle — uuid, cliente, carimbos — são comuns).
// No Supabase as colunas JSON são jsonb; aqui são TEXT com JSON.
const COLUNAS: Record<TabelaPorCliente, { texto: string[]; json: string[] }> = {
  anamneses: { texto: [], json: ['respostas'] },
  avaliacoes: { texto: ['data', 'metas', 'proxima_em'], json: ['dados'] },
  treinos: { texto: ['data', 'tipo', 'titulo', 'observacoes'], json: ['dados'] },
  // `valor` é número: passa direto, como o resto das colunas "texto" (sem conversão).
  prontidoes: { texto: ['data', 'tipo', 'valor'], json: ['dados'] },
  series_executadas: { texto: ['sessao_uuid', 'data', 'exercicio', 'numero', 'repeticoes', 'carga_kg', 'tipo'], json: [] },
};

async function enviarPorCliente(
  db: SQLiteDatabase,
  tabela: TabelaPorCliente,
): Promise<{ enviados: number; conflitos: number }> {
  const { texto, json } = COLUNAS[tabela];
  const colunas = [...texto, ...json].map((c) => `t.${c}`).join(', ');
  const pendentes = await db.getAllAsync<Record<string, string | null> & LinhaPendente & { cliente_uuid: string; criado_em: string }>(
    `SELECT t.uuid, c.uuid AS cliente_uuid, ${colunas}, t.criado_em, t.atualizado_em, t.sincronizado_em
     FROM ${tabela} t
     JOIN clientes c ON c.id = t.cliente_id
     WHERE t.sincronizado_em IS NULL OR t.sincronizado_em < t.atualizado_em`,
  );
  const conflitos = await contarConflitos(tabela, pendentes);
  for (const linha of pendentes) {
    const registro: Record<string, unknown> = {
      id: linha.uuid,
      cliente_id: linha.cliente_uuid,
      criado_em: linha.criado_em,
      atualizado_em: linha.atualizado_em,
    };
    for (const c of texto) registro[c] = linha[c];
    for (const c of json) registro[c] = linha[c] ? JSON.parse(linha[c] as string) : {};
    const { error } = await supabase.from(tabela).upsert(registro, { onConflict: 'id' });
    if (error) throw new Error(`Falha ao enviar ${tabela}: ${error.message}`);
    await db.runAsync(`UPDATE ${tabela} SET sincronizado_em = ? WHERE uuid = ?`, [linha.atualizado_em, linha.uuid]);
  }
  return { enviados: pendentes.length, conflitos };
}

async function receberPorCliente(db: SQLiteDatabase, tabela: TabelaPorCliente): Promise<number> {
  const { texto, json } = COLUNAS[tabela];
  const { data, error } = await supabase.from(tabela).select('*');
  if (error) throw new Error(`Falha ao buscar ${tabela}: ${error.message}`);
  let recebidos = 0;
  for (const remoto of data ?? []) {
    const valores = [...texto.map((c) => remoto[c] ?? null), ...json.map((c) => JSON.stringify(remoto[c] ?? {}))];
    const local = await db.getFirstAsync<{ id: number; atualizado_em: string; sincronizado_em: string | null }>(
      `SELECT id, atualizado_em, sincronizado_em FROM ${tabela} WHERE uuid = ?`,
      [remoto.id],
    );
    if (local) {
      if (!pendenteLocal(local) && maisNovo(remoto.atualizado_em, local.atualizado_em)) {
        const sets = [...texto, ...json].map((c) => `${c} = ?`).join(', ');
        await db.runAsync(`UPDATE ${tabela} SET ${sets}, atualizado_em = ?, sincronizado_em = ? WHERE id = ?`, [
          ...valores,
          remoto.atualizado_em,
          remoto.atualizado_em,
          local.id,
        ]);
        recebidos++;
      }
      continue;
    }
    const cliente = await db.getFirstAsync<{ id: number }>(`SELECT id FROM clientes WHERE uuid = ?`, [remoto.cliente_id]);
    if (!cliente) continue; // cliente ainda não chegou neste aparelho — pega no próximo sync
    if (tabela === 'anamneses') {
      // Anamnese é única por cliente no SQLite: se já existe uma local com outro uuid (criada
      // antes desta regra de uuid = uuid do cliente), não duplica.
      const existente = await db.getFirstAsync<{ id: number }>(`SELECT id FROM anamneses WHERE cliente_id = ?`, [cliente.id]);
      if (existente) continue;
    }
    const cols = [...texto, ...json];
    await db.runAsync(
      `INSERT INTO ${tabela} (cliente_id, ${cols.join(', ')}, criado_em, uuid, atualizado_em, sincronizado_em)
       VALUES (?, ${cols.map(() => '?').join(', ')}, ?, ?, ?, ?)`,
      [cliente.id, ...valores, remoto.criado_em, remoto.id, remoto.atualizado_em, remoto.atualizado_em],
    );
    recebidos++;
  }
  return recebidos;
}
