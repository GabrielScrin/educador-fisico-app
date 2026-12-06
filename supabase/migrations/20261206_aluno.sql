-- Conta do aluno (ARCO Fase 1, fecha a etapa 01).
-- O profissional gera um código de convite por cliente; o aluno cria conta, informa o código e
-- fica vinculado (clientes.aluno_id). O aluno NÃO recebe acesso direto às tabelas: tudo passa por
-- funções que só enxergam o cliente dele, então nenhuma policy existente muda.

alter table public.clientes add column if not exists aluno_id uuid references auth.users(id) on delete set null;
create index if not exists idx_clientes_aluno on public.clientes(aluno_id);

create table if not exists public.convites (
  codigo text primary key,
  educador_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  criado_em timestamptz not null default now(),
  usado_em timestamptz
);
create index if not exists idx_convites_cliente on public.convites(cliente_id);
alter table public.convites enable row level security;
drop policy if exists "convites_own" on public.convites;
create policy "convites_own" on public.convites for all
  using (educador_id = (select auth.uid())) with check (educador_id = (select auth.uid()));
grant select, insert, update, delete on public.convites to authenticated;

-- Profissional: gera (ou renova) o código do cliente. Roda com as permissões do chamador, então a
-- RLS garante que o cliente é dele. Alfabeto sem 0/O/1/I para ditar o código sem confusão.
create or replace function public.gerar_convite(p_cliente uuid) returns text
language plpgsql set search_path = public as $$
declare
  v_codigo text;
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if not exists (select 1 from public.clientes where id = p_cliente) then
    raise exception 'Cliente não encontrado';
  end if;
  delete from public.convites where cliente_id = p_cliente and usado_em is null;
  loop
    v_codigo := '';
    for i in 1..8 loop
      v_codigo := v_codigo || substr(v_alfabeto, 1 + floor(random() * length(v_alfabeto))::int, 1);
    end loop;
    begin
      insert into public.convites (codigo, cliente_id) values (v_codigo, p_cliente);
      return v_codigo;
    exception when unique_violation then
      -- código repetido: sorteia outro
    end;
  end loop;
end $$;

-- Aluno: usa o código e se vincula ao cliente. O profissional não pode se vincular ao próprio cliente.
create or replace function public.vincular_aluno(p_codigo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_convite public.convites;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  select * into v_convite from public.convites
    where codigo = upper(trim(p_codigo)) and usado_em is null for update;
  if not found then raise exception 'Código inválido ou já usado'; end if;
  if v_convite.educador_id = auth.uid() then raise exception 'O código é para o aluno, não para o profissional'; end if;
  update public.clientes set aluno_id = auth.uid() where id = v_convite.cliente_id;
  update public.convites set usado_em = now() where codigo = v_convite.codigo;
  return v_convite.cliente_id;
end $$;

-- Aluno: quem sou eu (vazio se a conta não é de aluno).
create or replace function public.meu_cliente() returns table (id uuid, nome text)
language sql stable security definer set search_path = public as $$
  select c.id, c.nome from public.clientes c where c.aluno_id = auth.uid() limit 1;
$$;

create or replace function public.minha_anamnese() returns table (respostas jsonb, atualizado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select a.respostas, a.atualizado_em from public.anamneses a
  join public.clientes c on c.id = a.cliente_id where c.aluno_id = auth.uid() limit 1;
$$;

-- O aluno grava só as respostas dele: os campos do profissional (resumo e nível de treinamento)
-- nunca são sobrescritos. O id da anamnese é o do cliente, igual ao que o app do profissional usa.
create or replace function public.salvar_minha_anamnese(p_respostas jsonb) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  v_cliente public.clientes;
  v_agora timestamptz := now();
begin
  select * into v_cliente from public.clientes where aluno_id = auth.uid() limit 1;
  if not found then raise exception 'Conta sem cliente vinculado'; end if;
  insert into public.anamneses (id, educador_id, cliente_id, respostas, criado_em, atualizado_em)
    values (v_cliente.id, v_cliente.educador_id, v_cliente.id,
            coalesce(p_respostas, '{}'::jsonb) - 'resumo_profissional' - 'nivel_classificacao', v_agora, v_agora)
  on conflict (id) do update
    set respostas = public.anamneses.respostas
                    || (coalesce(p_respostas, '{}'::jsonb) - 'resumo_profissional' - 'nivel_classificacao'),
        atualizado_em = v_agora;
  return v_agora;
end $$;

revoke all on function public.gerar_convite(uuid), public.vincular_aluno(text), public.meu_cliente(),
  public.minha_anamnese(), public.salvar_minha_anamnese(jsonb) from public, anon;
grant execute on function public.gerar_convite(uuid), public.vincular_aluno(text), public.meu_cliente(),
  public.minha_anamnese(), public.salvar_minha_anamnese(jsonb) to authenticated;
