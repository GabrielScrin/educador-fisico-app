-- Tipo da série executada: aquecimento, drop ou falha (nulo = série normal).
-- Só acréscimo; versões antigas do app não enviam a coluna. Espelha a migração local 8.
alter table public.series_executadas add column if not exists tipo text
  check (tipo in ('aquecimento', 'drop', 'falha'));
