-- ARCO Fase 1 — anamnese (etapa 01) e avaliação física (etapa 02).
-- Só acréscimos: colunas novas (anuláveis) em clientes e duas tabelas novas. Versões antigas do
-- app continuam funcionando (não enviam as colunas novas, que ficam nulas).
-- Espelha a migração local 4 em src/db/schema.ts.

alter table public.clientes add column if not exists nascimento date;
alter table public.clientes add column if not exists sexo text check (sexo in ('F', 'M'));
alter table public.clientes add column if not exists altura_cm real;
alter table public.clientes add column if not exists objetivo text;
alter table public.clientes add column if not exists frequencia_semanal integer;

-- Uma anamnese por cliente. O app usa o uuid do próprio cliente como id da anamnese, então dois
-- aparelhos que criem a anamnese do mesmo cliente gravam a mesma linha (last-write-wins).
create table if not exists public.anamneses (
  id uuid primary key,
  educador_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  respostas jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  educador_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  data date not null,
  dados jsonb not null default '{}'::jsonb,
  metas text,
  proxima_em date,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_anamneses_cliente on public.anamneses(cliente_id);
create index if not exists idx_anamneses_educador on public.anamneses(educador_id);
create index if not exists idx_avaliacoes_cliente on public.avaliacoes(cliente_id);
create index if not exists idx_avaliacoes_educador on public.avaliacoes(educador_id);

alter table public.anamneses enable row level security;
alter table public.avaliacoes enable row level security;

drop policy if exists "anamneses_own" on public.anamneses;
create policy "anamneses_own" on public.anamneses for all
  using (educador_id = (select auth.uid())) with check (educador_id = (select auth.uid()));

drop policy if exists "avaliacoes_own" on public.avaliacoes;
create policy "avaliacoes_own" on public.avaliacoes for all
  using (educador_id = (select auth.uid())) with check (educador_id = (select auth.uid()));

grant select, insert, update, delete on public.anamneses to authenticated;
grant select, insert, update, delete on public.avaliacoes to authenticated;
