-- ARCO Fase 2 — calendário e prescrição (etapas 03 e 04) e prontidão (etapa 05).
-- Só acréscimos. Espelha a migração local 6 em src/db/schema.ts.

create table if not exists public.treinos (
  id uuid primary key default gen_random_uuid(),
  educador_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  data date not null,
  tipo text not null check (tipo in ('forca', 'aerobio')),
  titulo text,
  dados jsonb not null default '{}'::jsonb,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.prontidoes (
  id uuid primary key default gen_random_uuid(),
  educador_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  data date not null,
  tipo text not null check (tipo in ('bem_estar', 'cmj', 'vfc')),
  valor real not null,
  dados jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_treinos_cliente on public.treinos(cliente_id, data);
create index if not exists idx_treinos_educador on public.treinos(educador_id);
create index if not exists idx_prontidoes_cliente on public.prontidoes(cliente_id, data);
create index if not exists idx_prontidoes_educador on public.prontidoes(educador_id);

alter table public.treinos enable row level security;
alter table public.prontidoes enable row level security;

drop policy if exists "treinos_own" on public.treinos;
create policy "treinos_own" on public.treinos for all
  using (educador_id = (select auth.uid())) with check (educador_id = (select auth.uid()));

drop policy if exists "prontidoes_own" on public.prontidoes;
create policy "prontidoes_own" on public.prontidoes for all
  using (educador_id = (select auth.uid())) with check (educador_id = (select auth.uid()));

grant select, insert, update, delete on public.treinos to authenticated;
grant select, insert, update, delete on public.prontidoes to authenticated;
