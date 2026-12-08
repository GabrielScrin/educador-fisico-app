import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { ModalidadeProntidao } from '@/constants/prontidao';
import type { DadosTreino, TipoTreino } from '@/constants/treino';

export type Sexo = 'F' | 'M';

export type Cliente = {
  id: number;
  nome: string;
  contato: string | null;
  criado_em: string;
  nascimento: string | null; // AAAA-MM-DD
  sexo: Sexo | null;
  altura_cm: number | null;
  objetivo: string | null;
  frequencia_semanal: number | null;
  uuid: string;
  atualizado_em: string;
  sincronizado_em: string | null;
};

export type Sessao = {
  id: number;
  cliente_id: number;
  iniciada_em: string;
  finalizada_em: string | null;
  nota: string | null;
  uuid: string;
  atualizado_em: string;
  sincronizado_em: string | null;
};

export type TipoLeitura = 'borg' | 'omni' | 'dor' | 'fc';

export type Leitura = {
  id: number;
  sessao_id: number;
  tipo: TipoLeitura;
  valor: number;
  registrada_em: string;
  uuid: string;
  atualizado_em: string;
  sincronizado_em: string | null;
};

export type ResumoSessao = Sessao & {
  media_borg: number | null;
  media_omni: number | null;
  media_dor: number | null;
  media_fc: number | null;
  total_leituras: number;
};

export type ClienteComResumo = Cliente & {
  ultima_sessao_em: string | null;
  ultima_sessao_fim: string | null;
  ultima_media_borg: number | null;
  ultima_media_omni: number | null;
  ultima_media_dor: number | null;
};

export type ResumoGeralCliente = {
  media_omni: number | null;
  pico_dor: number | null;
  tempo_medio_min: number | null;
  total_sessoes: number;
};

export type SessaoEmAndamento = Sessao & {
  cliente_nome: string;
  cliente_contato: string | null;
  ultimo_tipo: TipoLeitura | null;
  ultimo_valor: number | null;
  total_leituras: number;
};

export type ResumoGeralApp = {
  sessoes_semana: number;
  clientes_ativos_mes: number;
  total_clientes: number;
  alertas_dor: number;
};

export async function listarClientes(db: SQLiteDatabase, busca?: string): Promise<Cliente[]> {
  if (busca && busca.trim().length > 0) {
    return db.getAllAsync<Cliente>(
      `SELECT * FROM clientes WHERE nome LIKE ? ORDER BY nome ASC`,
      [`%${busca.trim()}%`],
    );
  }
  return db.getAllAsync<Cliente>(`SELECT * FROM clientes ORDER BY nome ASC`);
}

// Lista de clientes com a telemetria da última sessão embutida — alimenta os cartões da tela
// inicial (Borg/OMNI/Dor mais recentes, sem precisar de uma query por cliente).
export async function listarClientesComResumo(
  db: SQLiteDatabase,
  busca?: string,
): Promise<ClienteComResumo[]> {
  const filtro = busca && busca.trim().length > 0 ? `%${busca.trim()}%` : null;
  return db.getAllAsync<ClienteComResumo>(
    `
    SELECT
      c.*,
      s.iniciada_em AS ultima_sessao_em,
      s.finalizada_em AS ultima_sessao_fim,
      (SELECT AVG(valor) FROM leituras WHERE sessao_id = s.id AND tipo = 'borg') AS ultima_media_borg,
      (SELECT AVG(valor) FROM leituras WHERE sessao_id = s.id AND tipo = 'omni') AS ultima_media_omni,
      (SELECT AVG(valor) FROM leituras WHERE sessao_id = s.id AND tipo = 'dor') AS ultima_media_dor
    FROM clientes c
    LEFT JOIN sessoes s ON s.id = (
      SELECT id FROM sessoes WHERE cliente_id = c.id ORDER BY iniciada_em DESC LIMIT 1
    )
    WHERE (? IS NULL OR c.nome LIKE ?)
    ORDER BY c.nome ASC
    `,
    [filtro, filtro],
  );
}

// Telemetria agregada de todas as sessões do cliente — alimenta os cartões de resumo do
// prontuário (carga média OMNI, pico de dor histórico, duração média de sessão).
export async function buscarResumoGeralCliente(
  db: SQLiteDatabase,
  clienteId: number,
): Promise<ResumoGeralCliente> {
  const linha = await db.getFirstAsync<{
    media_omni: number | null;
    pico_dor: number | null;
    tempo_medio_min: number | null;
    total_sessoes: number;
  }>(
    `
    SELECT
      (SELECT AVG(l.valor) FROM leituras l JOIN sessoes s ON s.id = l.sessao_id
        WHERE s.cliente_id = ? AND l.tipo = 'omni') AS media_omni,
      (SELECT MAX(l.valor) FROM leituras l JOIN sessoes s ON s.id = l.sessao_id
        WHERE s.cliente_id = ? AND l.tipo = 'dor') AS pico_dor,
      (SELECT AVG((julianday(finalizada_em) - julianday(iniciada_em)) * 24 * 60)
        FROM sessoes WHERE cliente_id = ? AND finalizada_em IS NOT NULL) AS tempo_medio_min,
      (SELECT COUNT(*) FROM sessoes WHERE cliente_id = ?) AS total_sessoes
    `,
    [clienteId, clienteId, clienteId, clienteId],
  );
  return linha ?? { media_omni: null, pico_dor: null, tempo_medio_min: null, total_sessoes: 0 };
}

export async function buscarCliente(db: SQLiteDatabase, id: number): Promise<Cliente | null> {
  return db.getFirstAsync<Cliente>(`SELECT * FROM clientes WHERE id = ?`, [id]);
}

// Dados do cadastro do cliente além do nome. Todos opcionais: o cadastro rápido continua sendo
// só o nome, e o resto é preenchido quando o profissional fizer a anamnese/avaliação.
export type DadosCliente = {
  nome: string;
  contato?: string | null;
  nascimento?: string | null;
  sexo?: Sexo | null;
  altura_cm?: number | null;
  objetivo?: string | null;
  frequencia_semanal?: number | null;
};

export async function criarCliente(db: SQLiteDatabase, dados: DadosCliente): Promise<number> {
  const agora = new Date().toISOString();
  const resultado = await db.runAsync(
    `INSERT INTO clientes (nome, contato, nascimento, sexo, altura_cm, objetivo, frequencia_semanal, criado_em, uuid, atualizado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dados.nome.trim(),
      dados.contato?.trim() || null,
      dados.nascimento || null,
      dados.sexo ?? null,
      dados.altura_cm ?? null,
      dados.objetivo?.trim() || null,
      dados.frequencia_semanal ?? null,
      agora,
      Crypto.randomUUID(),
      agora,
    ],
  );
  return resultado.lastInsertRowId;
}

// Grava atualizado_em também: sem isso a edição nunca era marcada como pendente e não subia
// na sincronização (bug anterior a esta função ganhar os campos novos).
export async function atualizarCliente(db: SQLiteDatabase, id: number, dados: DadosCliente): Promise<void> {
  await db.runAsync(
    `UPDATE clientes SET nome = ?, contato = ?, nascimento = ?, sexo = ?, altura_cm = ?, objetivo = ?,
       frequencia_semanal = ?, atualizado_em = ? WHERE id = ?`,
    [
      dados.nome.trim(),
      dados.contato?.trim() || null,
      dados.nascimento || null,
      dados.sexo ?? null,
      dados.altura_cm ?? null,
      dados.objetivo?.trim() || null,
      dados.frequencia_semanal ?? null,
      new Date().toISOString(),
      id,
    ],
  );
}

// Cascateia pra sessões e leituras do cliente via ON DELETE CASCADE (schema.ts) — requer
// PRAGMA foreign_keys = ON, ligado uma vez no onInit do SQLiteProvider (src/app/_layout.tsx).
export async function excluirCliente(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM clientes WHERE id = ?`, [id]);
}

export async function listarSessoesPorCliente(
  db: SQLiteDatabase,
  clienteId: number,
): Promise<ResumoSessao[]> {
  return db.getAllAsync<ResumoSessao>(
    `
    SELECT
      s.*,
      (SELECT AVG(valor) FROM leituras WHERE sessao_id = s.id AND tipo = 'borg') AS media_borg,
      (SELECT AVG(valor) FROM leituras WHERE sessao_id = s.id AND tipo = 'omni') AS media_omni,
      (SELECT AVG(valor) FROM leituras WHERE sessao_id = s.id AND tipo = 'dor') AS media_dor,
      (SELECT AVG(valor) FROM leituras WHERE sessao_id = s.id AND tipo = 'fc') AS media_fc,
      (SELECT COUNT(*) FROM leituras WHERE sessao_id = s.id) AS total_leituras
    FROM sessoes s
    WHERE s.cliente_id = ?
    ORDER BY s.iniciada_em DESC
    `,
    [clienteId],
  );
}

export async function criarSessao(db: SQLiteDatabase, clienteId: number): Promise<number> {
  const agora = new Date().toISOString();
  const resultado = await db.runAsync(
    `INSERT INTO sessoes (cliente_id, iniciada_em, uuid, atualizado_em) VALUES (?, ?, ?, ?)`,
    [clienteId, agora, Crypto.randomUUID(), agora],
  );
  return resultado.lastInsertRowId;
}

export async function buscarSessao(db: SQLiteDatabase, id: number): Promise<Sessao | null> {
  return db.getFirstAsync<Sessao>(`SELECT * FROM sessoes WHERE id = ?`, [id]);
}

// Cascateia pra leituras da sessão via ON DELETE CASCADE (mesma ressalva de excluirCliente).
export async function excluirSessao(db: SQLiteDatabase, id: number): Promise<void> {
  // As séries executadas apontam pro uuid da sessão (sem chave estrangeira): apaga junto.
  await db.runAsync(`DELETE FROM series_executadas WHERE sessao_uuid = (SELECT uuid FROM sessoes WHERE id = ?)`, [id]);
  await db.runAsync(`DELETE FROM sessoes WHERE id = ?`, [id]);
}

// Sessões abertas (ainda não finalizadas) de qualquer cliente — alimenta a aba "Treino Ativo",
// pra retomar rápido uma sessão que ficou em andamento.
export async function listarSessoesEmAndamento(db: SQLiteDatabase): Promise<SessaoEmAndamento[]> {
  return db.getAllAsync<SessaoEmAndamento>(
    `
    SELECT
      s.*,
      c.nome AS cliente_nome,
      c.contato AS cliente_contato,
      (SELECT tipo FROM leituras WHERE sessao_id = s.id ORDER BY registrada_em DESC LIMIT 1) AS ultimo_tipo,
      (SELECT valor FROM leituras WHERE sessao_id = s.id ORDER BY registrada_em DESC LIMIT 1) AS ultimo_valor,
      (SELECT COUNT(*) FROM leituras WHERE sessao_id = s.id) AS total_leituras
    FROM sessoes s
    JOIN clientes c ON c.id = s.cliente_id
    WHERE s.finalizada_em IS NULL
    ORDER BY s.iniciada_em DESC
    `,
  );
}

// Telemetria agregada de todo o consultório — alimenta a aba "Evolução" (sessões da semana,
// clientes ativos no mês, alertas de dor abertos).
export async function buscarResumoGeralApp(
  db: SQLiteDatabase,
  desdeSemanaIso: string,
  desdeMesIso: string,
): Promise<ResumoGeralApp> {
  const linha = await db.getFirstAsync<{
    sessoes_semana: number;
    clientes_ativos_mes: number;
    total_clientes: number;
  }>(
    `
    SELECT
      (SELECT COUNT(*) FROM sessoes WHERE iniciada_em >= ?) AS sessoes_semana,
      (SELECT COUNT(DISTINCT cliente_id) FROM sessoes WHERE iniciada_em >= ?) AS clientes_ativos_mes,
      (SELECT COUNT(*) FROM clientes) AS total_clientes
    `,
    [desdeSemanaIso, desdeMesIso],
  );
  const clientes = await listarClientesComResumo(db);
  const alertasDor = clientes.filter((c) => (c.ultima_media_dor ?? 0) >= 4).length;
  return {
    sessoes_semana: linha?.sessoes_semana ?? 0,
    clientes_ativos_mes: linha?.clientes_ativos_mes ?? 0,
    total_clientes: linha?.total_clientes ?? 0,
    alertas_dor: alertasDor,
  };
}

// Salva a nota como rascunho assim que o educador digita, sem esperar o fim da sessão — evita
// perder a anotação clínica se o app fechar antes de "Finalizar".
export async function atualizarNotaSessao(
  db: SQLiteDatabase,
  sessaoId: number,
  nota: string | null,
): Promise<void> {
  await db.runAsync(`UPDATE sessoes SET nota = ?, atualizado_em = ? WHERE id = ?`, [
    nota?.trim() || null,
    new Date().toISOString(),
    sessaoId,
  ]);
}

export async function finalizarSessao(
  db: SQLiteDatabase,
  sessaoId: number,
  nota: string | null,
): Promise<void> {
  const agora = new Date().toISOString();
  await db.runAsync(`UPDATE sessoes SET finalizada_em = ?, nota = ?, atualizado_em = ? WHERE id = ?`, [
    agora,
    nota?.trim() || null,
    agora,
    sessaoId,
  ]);
}

export async function registrarLeitura(
  db: SQLiteDatabase,
  sessaoId: number,
  tipo: TipoLeitura,
  valor: number,
): Promise<void> {
  const agora = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO leituras (sessao_id, tipo, valor, registrada_em, uuid, atualizado_em) VALUES (?, ?, ?, ?, ?, ?)`,
    [sessaoId, tipo, valor, agora, Crypto.randomUUID(), agora],
  );
}

export async function listarLeituras(db: SQLiteDatabase, sessaoId: number): Promise<Leitura[]> {
  return db.getAllAsync<Leitura>(
    `SELECT * FROM leituras WHERE sessao_id = ? ORDER BY registrada_em ASC`,
    [sessaoId],
  );
}

export async function atualizarLeitura(
  db: SQLiteDatabase,
  id: number,
  valor: number,
): Promise<void> {
  await db.runAsync(`UPDATE leituras SET valor = ? WHERE id = ?`, [valor, id]);
}

export async function excluirLeitura(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM leituras WHERE id = ?`, [id]);
}

// ---------------------------------------------------------------------------------------------
// Anamnese (etapa 01) — uma por cliente, atualizada no lugar.

export type RespostasAnamnese = Record<string, string | string[]>;

export type Anamnese = {
  id: number;
  cliente_id: number;
  respostas: RespostasAnamnese;
  criado_em: string;
  atualizado_em: string;
};

export async function buscarAnamnese(db: SQLiteDatabase, clienteId: number): Promise<Anamnese | null> {
  const linha = await db.getFirstAsync<Omit<Anamnese, 'respostas'> & { respostas: string }>(
    `SELECT id, cliente_id, respostas, criado_em, atualizado_em FROM anamneses WHERE cliente_id = ?`,
    [clienteId],
  );
  if (!linha) return null;
  return { ...linha, respostas: lerJson<RespostasAnamnese>(linha.respostas, {}) };
}

export async function salvarAnamnese(
  db: SQLiteDatabase,
  clienteId: number,
  respostas: RespostasAnamnese,
): Promise<void> {
  const agora = new Date().toISOString();
  const json = JSON.stringify(respostas);
  const existente = await db.getFirstAsync<{ id: number }>(`SELECT id FROM anamneses WHERE cliente_id = ?`, [clienteId]);
  if (existente) {
    await db.runAsync(`UPDATE anamneses SET respostas = ?, atualizado_em = ? WHERE id = ?`, [json, agora, existente.id]);
  } else {
    // O uuid da anamnese é o do cliente (uma por cliente): dois aparelhos — ou o profissional e
    // o aluno — que criem a anamnese do mesmo cliente antes de sincronizar gravam a MESMA linha
    // remota, em vez de duas anamneses concorrentes.
    const cliente = await db.getFirstAsync<{ uuid: string }>(`SELECT uuid FROM clientes WHERE id = ?`, [clienteId]);
    await db.runAsync(
      `INSERT INTO anamneses (cliente_id, respostas, criado_em, uuid, atualizado_em) VALUES (?, ?, ?, ?, ?)`,
      [clienteId, json, agora, cliente?.uuid ?? Crypto.randomUUID(), agora],
    );
  }
}

// ---------------------------------------------------------------------------------------------
// Avaliação física (etapa 02) — uma linha por data; cada uma guarda só os pilares medidos nela.
// O tipo dos dados está em src/constants/avaliacao.ts.

export type DadosAvaliacao = Record<string, Record<string, number | string>>;

export type Avaliacao = {
  id: number;
  cliente_id: number;
  data: string; // AAAA-MM-DD
  dados: DadosAvaliacao;
  metas: string | null;
  proxima_em: string | null;
  criado_em: string;
  atualizado_em: string;
};

type LinhaAvaliacao = Omit<Avaliacao, 'dados'> & { dados: string };

function paraAvaliacao(linha: LinhaAvaliacao): Avaliacao {
  return { ...linha, dados: lerJson<DadosAvaliacao>(linha.dados, {}) };
}

// Mais recente primeiro.
export async function listarAvaliacoes(db: SQLiteDatabase, clienteId: number): Promise<Avaliacao[]> {
  const linhas = await db.getAllAsync<LinhaAvaliacao>(
    `SELECT id, cliente_id, data, dados, metas, proxima_em, criado_em, atualizado_em
     FROM avaliacoes WHERE cliente_id = ? ORDER BY data DESC, criado_em DESC`,
    [clienteId],
  );
  return linhas.map(paraAvaliacao);
}

export async function buscarAvaliacao(db: SQLiteDatabase, id: number): Promise<Avaliacao | null> {
  const linha = await db.getFirstAsync<LinhaAvaliacao>(
    `SELECT id, cliente_id, data, dados, metas, proxima_em, criado_em, atualizado_em FROM avaliacoes WHERE id = ?`,
    [id],
  );
  return linha ? paraAvaliacao(linha) : null;
}

export async function salvarAvaliacao(
  db: SQLiteDatabase,
  avaliacao: { id?: number; cliente_id: number; data: string; dados: DadosAvaliacao; metas: string | null; proxima_em: string | null },
): Promise<number> {
  const agora = new Date().toISOString();
  const json = JSON.stringify(avaliacao.dados);
  if (avaliacao.id) {
    await db.runAsync(
      `UPDATE avaliacoes SET data = ?, dados = ?, metas = ?, proxima_em = ?, atualizado_em = ? WHERE id = ?`,
      [avaliacao.data, json, avaliacao.metas?.trim() || null, avaliacao.proxima_em || null, agora, avaliacao.id],
    );
    return avaliacao.id;
  }
  const resultado = await db.runAsync(
    `INSERT INTO avaliacoes (cliente_id, data, dados, metas, proxima_em, criado_em, uuid, atualizado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      avaliacao.cliente_id,
      avaliacao.data,
      json,
      avaliacao.metas?.trim() || null,
      avaliacao.proxima_em || null,
      agora,
      Crypto.randomUUID(),
      agora,
    ],
  );
  return resultado.lastInsertRowId;
}

export async function excluirAvaliacao(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM avaliacoes WHERE id = ?`, [id]);
}

// ---------------------------------------------------------------------------------------------
// Calendário e prescrição (etapas 03 e 04) e prontidão (etapa 05). Tipos da prescrição em
// src/constants/treino.ts; regras da prontidão em src/constants/prontidao.ts.

export type Treino = {
  id: number;
  cliente_id: number;
  data: string; // AAAA-MM-DD
  tipo: TipoTreino;
  titulo: string | null;
  dados: DadosTreino;
  observacoes: string | null;
  atualizado_em: string;
};

type LinhaTreino = Omit<Treino, 'dados'> & { dados: string };

const COLUNAS_TREINO = `id, cliente_id, data, tipo, titulo, dados, observacoes, atualizado_em`;

function paraTreino(linha: LinhaTreino): Treino {
  return { ...linha, dados: lerJson<DadosTreino>(linha.dados, {}) };
}

// Treinos do intervalo [de, ate] (AAAA-MM-DD, inclusive), em ordem de data.
export async function listarTreinosPorPeriodo(db: SQLiteDatabase, clienteId: number, de: string, ate: string): Promise<Treino[]> {
  const linhas = await db.getAllAsync<LinhaTreino>(
    `SELECT ${COLUNAS_TREINO} FROM treinos WHERE cliente_id = ? AND data >= ? AND data <= ? ORDER BY data, id`,
    [clienteId, de, ate],
  );
  return linhas.map(paraTreino);
}

export async function buscarTreino(db: SQLiteDatabase, id: number): Promise<Treino | null> {
  const linha = await db.getFirstAsync<LinhaTreino>(`SELECT ${COLUNAS_TREINO} FROM treinos WHERE id = ?`, [id]);
  return linha ? paraTreino(linha) : null;
}

export async function salvarTreino(
  db: SQLiteDatabase,
  treino: { id?: number; cliente_id: number; data: string; tipo: TipoTreino; titulo: string | null; dados: DadosTreino; observacoes: string | null },
): Promise<number> {
  const agora = new Date().toISOString();
  const json = JSON.stringify(treino.dados);
  if (treino.id) {
    await db.runAsync(
      `UPDATE treinos SET data = ?, titulo = ?, dados = ?, observacoes = ?, atualizado_em = ? WHERE id = ?`,
      [treino.data, treino.titulo?.trim() || null, json, treino.observacoes?.trim() || null, agora, treino.id],
    );
    return treino.id;
  }
  const resultado = await db.runAsync(
    `INSERT INTO treinos (cliente_id, data, tipo, titulo, dados, observacoes, criado_em, uuid, atualizado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [treino.cliente_id, treino.data, treino.tipo, treino.titulo?.trim() || null, json, treino.observacoes?.trim() || null, agora, Crypto.randomUUID(), agora],
  );
  return resultado.lastInsertRowId;
}

export async function excluirTreino(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM treinos WHERE id = ?`, [id]);
}

// Copia o treino para outra data (ex.: repetir a semana). Devolve o id do novo treino.
export async function duplicarTreino(db: SQLiteDatabase, id: number, novaData: string): Promise<number | null> {
  const t = await buscarTreino(db, id);
  if (!t) return null;
  return salvarTreino(db, { cliente_id: t.cliente_id, data: novaData, tipo: t.tipo, titulo: t.titulo, dados: t.dados, observacoes: t.observacoes });
}

export type Prontidao = {
  id: number;
  cliente_id: number;
  data: string;
  tipo: ModalidadeProntidao;
  valor: number; // bem-estar: índice 0-100; CMJ: cm; VFC: lnRMSSD
  dados: Record<string, number | string>; // bem-estar: pontos de cada item
  criado_em: string;
};

type LinhaProntidao = Omit<Prontidao, 'dados'> & { dados: string };

function paraProntidao(linha: LinhaProntidao): Prontidao {
  return { ...linha, dados: lerJson<Prontidao['dados']>(linha.dados, {}) };
}

// Mais recente primeiro; `tipo` opcional filtra a modalidade.
export async function listarProntidoes(db: SQLiteDatabase, clienteId: number, tipo?: ModalidadeProntidao): Promise<Prontidao[]> {
  const linhas = await db.getAllAsync<LinhaProntidao>(
    `SELECT id, cliente_id, data, tipo, valor, dados, criado_em FROM prontidoes
     WHERE cliente_id = ? ${tipo ? 'AND tipo = ?' : ''} ORDER BY data DESC, id DESC`,
    tipo ? [clienteId, tipo] : [clienteId],
  );
  return linhas.map(paraProntidao);
}

export async function listarProntidoesPorPeriodo(db: SQLiteDatabase, clienteId: number, de: string, ate: string): Promise<Prontidao[]> {
  const linhas = await db.getAllAsync<LinhaProntidao>(
    `SELECT id, cliente_id, data, tipo, valor, dados, criado_em FROM prontidoes
     WHERE cliente_id = ? AND data >= ? AND data <= ? ORDER BY data, id`,
    [clienteId, de, ate],
  );
  return linhas.map(paraProntidao);
}

export async function registrarProntidao(
  db: SQLiteDatabase,
  p: { cliente_id: number; data: string; tipo: ModalidadeProntidao; valor: number; dados?: Prontidao['dados'] },
): Promise<number> {
  const agora = new Date().toISOString();
  const resultado = await db.runAsync(
    `INSERT INTO prontidoes (cliente_id, data, tipo, valor, dados, criado_em, uuid, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [p.cliente_id, p.data, p.tipo, p.valor, JSON.stringify(p.dados ?? {}), agora, Crypto.randomUUID(), agora],
  );
  return resultado.lastInsertRowId;
}

export async function excluirProntidao(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM prontidoes WHERE id = ?`, [id]);
}

function lerJson<T>(texto: string | null, padrao: T): T {
  if (!texto) return padrao;
  try {
    return JSON.parse(texto) as T;
  } catch {
    return padrao;
  }
}

// ---------------------------------------------------------------------------------------------
// Carga externa executada, série a série (etapa 06). Presa ao cliente e à sessão (pelo uuid).

export type TipoSerie = 'aquecimento' | 'drop' | 'falha';

export type SerieExecutada = {
  id: number;
  cliente_id: number;
  sessao_uuid: string;
  data: string; // AAAA-MM-DD
  exercicio: string;
  numero: number;
  repeticoes: number;
  carga_kg: number;
  tipo: TipoSerie | null; // null = série normal
};

const COLUNAS_SERIE = 'id, cliente_id, sessao_uuid, data, exercicio, numero, repeticoes, carga_kg, tipo';

export async function listarSeriesDaSessao(db: SQLiteDatabase, sessaoUuid: string): Promise<SerieExecutada[]> {
  return db.getAllAsync<SerieExecutada>(
    `SELECT ${COLUNAS_SERIE} FROM series_executadas WHERE sessao_uuid = ? ORDER BY criado_em, id`,
    [sessaoUuid],
  );
}

// Última carga usada pelo cliente nesse exercício (de qualquer sessão): sugestão para a próxima série.
export async function ultimaCargaDoExercicio(db: SQLiteDatabase, clienteId: number, exercicio: string): Promise<number | null> {
  const linha = await db.getFirstAsync<{ carga_kg: number }>(
    `SELECT carga_kg FROM series_executadas WHERE cliente_id = ? AND exercicio = ? COLLATE NOCASE AND tipo IS NOT 'aquecimento'
     ORDER BY data DESC, criado_em DESC, id DESC LIMIT 1`,
    [clienteId, exercicio],
  );
  return linha ? linha.carga_kg : null;
}

export async function registrarSerie(
  db: SQLiteDatabase,
  serie: { cliente_id: number; sessao_uuid: string; data: string; exercicio: string; repeticoes: number; carga_kg: number; tipo: TipoSerie | null },
): Promise<void> {
  const agora = new Date().toISOString();
  const anterior = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM series_executadas WHERE sessao_uuid = ? AND exercicio = ? COLLATE NOCASE`,
    [serie.sessao_uuid, serie.exercicio],
  );
  await db.runAsync(
    `INSERT INTO series_executadas (cliente_id, sessao_uuid, data, exercicio, numero, repeticoes, carga_kg, tipo, criado_em, uuid, atualizado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      serie.cliente_id,
      serie.sessao_uuid,
      serie.data,
      serie.exercicio.trim(),
      (anterior?.n ?? 0) + 1,
      serie.repeticoes,
      serie.carga_kg,
      serie.tipo,
      agora,
      Crypto.randomUUID(),
      agora,
    ],
  );
}

export async function excluirSerie(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM series_executadas WHERE id = ?`, [id]);
}

export async function listarSeriesDoCliente(db: SQLiteDatabase, clienteId: number): Promise<SerieExecutada[]> {
  return db.getAllAsync<SerieExecutada>(
    `SELECT ${COLUNAS_SERIE} FROM series_executadas WHERE cliente_id = ? ORDER BY data, criado_em, id`,
    [clienteId],
  );
}

// Histórico vindo de outro app. Não cria sessão (não há leituras nem duração confiável): as séries
// entram com um sessao_uuid "importado:<treino>", que também impede importar duas vezes.
export async function importarSeries(
  db: SQLiteDatabase,
  clienteId: number,
  series: (Omit<SerieExecutada, 'id' | 'cliente_id' | 'sessao_uuid'> & { inicio: string })[],
): Promise<number> {
  const agora = new Date().toISOString();
  let novas = 0;
  await db.withTransactionAsync(async () => {
    for (const s of series) {
      const origem = `importado:${s.inicio}`;
      const existe = await db.getFirstAsync(
        `SELECT id FROM series_executadas WHERE cliente_id = ? AND sessao_uuid = ? AND exercicio = ? COLLATE NOCASE AND numero = ?`,
        [clienteId, origem, s.exercicio, s.numero],
      );
      if (existe) continue;
      await db.runAsync(
        `INSERT INTO series_executadas (cliente_id, sessao_uuid, data, exercicio, numero, repeticoes, carga_kg, tipo, criado_em, uuid, atualizado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [clienteId, origem, s.data, s.exercicio, s.numero, s.repeticoes, s.carga_kg, s.tipo, agora, Crypto.randomUUID(), agora],
      );
      novas++;
    }
  });
  return novas;
}
