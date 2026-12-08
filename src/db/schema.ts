// Schema do banco local (SQLite via expo-sqlite). Continua sendo a fonte primária de dados —
// a sincronização com Supabase (ver src/lib/sync.ts) é backup/multi-dispositivo, não substitui
// o SQLite local (o app funciona 100% offline mesmo com login).
//
// MIGRATIONS é uma lista ordenada de passos; cada um roda exatamente uma vez, controlado por
// `PRAGMA user_version` (ver applyMigrations em src/db/migrate.ts). Nunca editar um passo já
// publicado — só adicionar um novo no fim da lista.

export const MIGRATIONS = [
  `
  CREATE TABLE IF NOT EXISTS clientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    contato TEXT,
    criado_em TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
    iniciada_em TEXT NOT NULL,
    finalizada_em TEXT,
    nota TEXT
  );

  CREATE TABLE IF NOT EXISTS leituras (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sessao_id INTEGER NOT NULL REFERENCES sessoes(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL CHECK (tipo IN ('borg', 'omni', 'dor', 'fc')),
    valor REAL NOT NULL,
    registrada_em TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessoes_cliente ON sessoes(cliente_id);
  CREATE INDEX IF NOT EXISTS idx_leituras_sessao ON leituras(sessao_id);
  `,
  // Sincronização com Supabase: cada linha ganha um uuid próprio (gerado no aparelho, é o que
  // vira o id remoto — o id local INTEGER continua só pra uso interno do SQLite) e um carimbo
  // de "alterado em" pra saber o que ainda não foi enviado (sincronizado_em nulo ou anterior a
  // atualizado_em = pendente de push).
  `
  ALTER TABLE clientes ADD COLUMN uuid TEXT;
  ALTER TABLE clientes ADD COLUMN atualizado_em TEXT;
  ALTER TABLE clientes ADD COLUMN sincronizado_em TEXT;

  ALTER TABLE sessoes ADD COLUMN uuid TEXT;
  ALTER TABLE sessoes ADD COLUMN atualizado_em TEXT;
  ALTER TABLE sessoes ADD COLUMN sincronizado_em TEXT;

  ALTER TABLE leituras ADD COLUMN uuid TEXT;
  ALTER TABLE leituras ADD COLUMN atualizado_em TEXT;
  ALTER TABLE leituras ADD COLUMN sincronizado_em TEXT;

  CREATE UNIQUE INDEX IF NOT EXISTS idx_clientes_uuid ON clientes(uuid);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_sessoes_uuid ON sessoes(uuid);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_leituras_uuid ON leituras(uuid);
  `,
  // Linhas criadas antes do passo anterior ficaram com atualizado_em NULL (a coluna nova entra
  // sempre nula) — a tabela remota exige NOT NULL nessa coluna, então o push falhava com "null
  // value in column atualizado_em" pra qualquer dado criado antes desta sessão. Backfill usando
  // o carimbo de criação de cada linha como aproximação razoável de "última alteração".
  `
  UPDATE clientes SET atualizado_em = criado_em WHERE atualizado_em IS NULL;
  UPDATE sessoes SET atualizado_em = iniciada_em WHERE atualizado_em IS NULL;
  UPDATE leituras SET atualizado_em = registrada_em WHERE atualizado_em IS NULL;
  `,
  // ARCO Fase 1 — anamnese (etapa 01) e avaliação física (etapa 02). O cliente ganha os dados
  // que os cálculos pedem (idade e sexo entram no % de gordura por dobras, altura no IMC).
  // A anamnese é uma por cliente (atualizada no lugar, sem histórico de datas, como no
  // relatório); a avaliação tem uma linha por data, cada uma com só os pilares medidos nela.
  // Respostas e medidas ficam em JSON: o questionário vai mudar com a revisão do conteúdo
  // clínico e isso não pode exigir migração a cada pergunta.
  `
  ALTER TABLE clientes ADD COLUMN nascimento TEXT;
  ALTER TABLE clientes ADD COLUMN sexo TEXT;
  ALTER TABLE clientes ADD COLUMN altura_cm REAL;
  ALTER TABLE clientes ADD COLUMN objetivo TEXT;
  ALTER TABLE clientes ADD COLUMN frequencia_semanal INTEGER;

  CREATE TABLE IF NOT EXISTS anamneses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL UNIQUE REFERENCES clientes(id) ON DELETE CASCADE,
    respostas TEXT NOT NULL,
    criado_em TEXT NOT NULL,
    uuid TEXT,
    atualizado_em TEXT NOT NULL,
    sincronizado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS avaliacoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    dados TEXT NOT NULL,
    metas TEXT,
    proxima_em TEXT,
    criado_em TEXT NOT NULL,
    uuid TEXT,
    atualizado_em TEXT NOT NULL,
    sincronizado_em TEXT
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_anamneses_uuid ON anamneses(uuid);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_avaliacoes_uuid ON avaliacoes(uuid);
  CREATE INDEX IF NOT EXISTS idx_avaliacoes_cliente ON avaliacoes(cliente_id);
  `,
  // Exclusões na sincronização: antes, apagar uma linha só apagava no aparelho e o próximo pull a
  // trazia de volta. Gatilhos anotam em "exclusoes" todo uuid já enviado à nuvem que foi apagado
  // (inclusive por cascata); o sync apaga na nuvem e limpa a anotação (ver src/lib/sync.ts).
  `
  CREATE TABLE IF NOT EXISTS exclusoes (
    tabela TEXT NOT NULL,
    uuid TEXT NOT NULL,
    PRIMARY KEY (tabela, uuid)
  );

  CREATE TRIGGER IF NOT EXISTS trg_clientes_excluido AFTER DELETE ON clientes
    WHEN OLD.uuid IS NOT NULL AND OLD.sincronizado_em IS NOT NULL
    BEGIN INSERT OR IGNORE INTO exclusoes (tabela, uuid) VALUES ('clientes', OLD.uuid); END;
  CREATE TRIGGER IF NOT EXISTS trg_sessoes_excluido AFTER DELETE ON sessoes
    WHEN OLD.uuid IS NOT NULL AND OLD.sincronizado_em IS NOT NULL
    BEGIN INSERT OR IGNORE INTO exclusoes (tabela, uuid) VALUES ('sessoes', OLD.uuid); END;
  CREATE TRIGGER IF NOT EXISTS trg_leituras_excluido AFTER DELETE ON leituras
    WHEN OLD.uuid IS NOT NULL AND OLD.sincronizado_em IS NOT NULL
    BEGIN INSERT OR IGNORE INTO exclusoes (tabela, uuid) VALUES ('leituras', OLD.uuid); END;
  CREATE TRIGGER IF NOT EXISTS trg_anamneses_excluido AFTER DELETE ON anamneses
    WHEN OLD.uuid IS NOT NULL AND OLD.sincronizado_em IS NOT NULL
    BEGIN INSERT OR IGNORE INTO exclusoes (tabela, uuid) VALUES ('anamneses', OLD.uuid); END;
  CREATE TRIGGER IF NOT EXISTS trg_avaliacoes_excluido AFTER DELETE ON avaliacoes
    WHEN OLD.uuid IS NOT NULL AND OLD.sincronizado_em IS NOT NULL
    BEGIN INSERT OR IGNORE INTO exclusoes (tabela, uuid) VALUES ('avaliacoes', OLD.uuid); END;
  `,
  // ARCO Fase 2 — calendário e prescrição (etapas 03 e 04) e prontidão (etapa 05). O treino de um
  // dia guarda a prescrição em JSON (força e aeróbio têm formas diferentes e vão mudar com a
  // revisão clínica). Prontidão: uma linha por medida (bem-estar, CMJ ou VFC); mais de uma no
  // mesmo dia é permitido (CMJ costuma ter várias tentativas).
  `
  CREATE TABLE IF NOT EXISTS treinos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('forca', 'aerobio')),
    titulo TEXT,
    dados TEXT NOT NULL,
    observacoes TEXT,
    criado_em TEXT NOT NULL,
    uuid TEXT,
    atualizado_em TEXT NOT NULL,
    sincronizado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS prontidoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('bem_estar', 'cmj', 'vfc')),
    valor REAL NOT NULL,
    dados TEXT NOT NULL,
    criado_em TEXT NOT NULL,
    uuid TEXT,
    atualizado_em TEXT NOT NULL,
    sincronizado_em TEXT
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_treinos_uuid ON treinos(uuid);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_prontidoes_uuid ON prontidoes(uuid);
  CREATE INDEX IF NOT EXISTS idx_treinos_cliente_data ON treinos(cliente_id, data);
  CREATE INDEX IF NOT EXISTS idx_prontidoes_cliente_data ON prontidoes(cliente_id, data);

  CREATE TRIGGER IF NOT EXISTS trg_treinos_excluido AFTER DELETE ON treinos
    WHEN OLD.uuid IS NOT NULL AND OLD.sincronizado_em IS NOT NULL
    BEGIN INSERT OR IGNORE INTO exclusoes (tabela, uuid) VALUES ('treinos', OLD.uuid); END;
  CREATE TRIGGER IF NOT EXISTS trg_prontidoes_excluido AFTER DELETE ON prontidoes
    WHEN OLD.uuid IS NOT NULL AND OLD.sincronizado_em IS NOT NULL
    BEGIN INSERT OR IGNORE INTO exclusoes (tabela, uuid) VALUES ('prontidoes', OLD.uuid); END;
  `,
  // ARCO Fase 3 — carga externa EXECUTADA, série a série (etapa 06). Presa ao cliente (como as
  // demais tabelas sincronizadas por cliente) e ligada à sessão pelo uuid da sessão, sem chave
  // estrangeira: assim a ordem de chegada no sync não importa.
  `
  CREATE TABLE IF NOT EXISTS series_executadas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
    sessao_uuid TEXT NOT NULL,
    data TEXT NOT NULL,
    exercicio TEXT NOT NULL,
    numero INTEGER NOT NULL,
    repeticoes REAL NOT NULL,
    carga_kg REAL NOT NULL,
    criado_em TEXT NOT NULL,
    uuid TEXT,
    atualizado_em TEXT NOT NULL,
    sincronizado_em TEXT
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_series_executadas_uuid ON series_executadas(uuid);
  CREATE INDEX IF NOT EXISTS idx_series_executadas_sessao ON series_executadas(sessao_uuid);
  CREATE INDEX IF NOT EXISTS idx_series_executadas_cliente ON series_executadas(cliente_id, data);

  CREATE TRIGGER IF NOT EXISTS trg_series_executadas_excluido AFTER DELETE ON series_executadas
    WHEN OLD.uuid IS NOT NULL AND OLD.sincronizado_em IS NOT NULL
    BEGIN INSERT OR IGNORE INTO exclusoes (tabela, uuid) VALUES ('series_executadas', OLD.uuid); END;
  `,
  // Tipo da série: 'aquecimento', 'drop' ou 'falha' (nulo = normal).
  `
  ALTER TABLE series_executadas ADD COLUMN tipo TEXT;
  `,
];
