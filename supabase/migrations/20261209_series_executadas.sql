-- ARCO Fase 3 — carga externa executada, série a série (etapa 06).
-- Só acréscimos. Espelha a migração local 7 em src/db/schema.ts.
-- sessao_uuid guarda o id da sessão sem chave estrangeira (a ordem de chegada no sync não importa).

create table if not exists public.series_executadas (
  id uuid primary key default gen_random_uuid(),
  educador_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  sessao_uuid text not null,
  data date not null,
  exercicio text not null,
  numero integer not null,
  repeticoes real not null,
  carga_kg real not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_series_executadas_cliente on public.series_executadas(cliente_id, data);
create index if not exists idx_series_executadas_sessao on public.series_executadas(sessao_uuid);
create index if not exists idx_series_executadas_educador on public.series_executadas(educador_id);

alter table public.series_executadas enable row level security;

drop policy if exists "series_executadas_own" on public.series_executadas;
create policy "series_executadas_own" on public.series_executadas for all
  using (educador_id = (select auth.uid())) with check (educador_id = (select auth.uid()));

grant select, insert, update, delete on public.series_executadas to authenticated;
