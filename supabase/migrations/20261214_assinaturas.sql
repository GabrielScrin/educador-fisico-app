-- Cobrança: 7 dias grátis (6 meses para quem tem bônus, ex.: alunos da pós) e depois assinatura mensal pelo Stripe (só o profissional paga).
-- O app não lê nem grava estas tabelas: consulta meu_acesso(); quem grava é a função stripe-webhook.

create table if not exists public.assinaturas (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null, -- status do Stripe, ou 'cortesia' (acesso sem cobrança)
  valido_ate timestamptz,
  cancela_no_fim boolean not null default false,
  stripe_customer_id text,
  stripe_subscription_id text unique,
  atualizado_em timestamptz not null default now()
);

-- Quando a cobrança começou: contas anteriores ganham os 7 dias a partir daqui.
create table if not exists public.cobranca_config (
  unico boolean primary key default true check (unico),
  inicio timestamptz not null default now()
);
insert into public.cobranca_config default values on conflict do nothing;

-- Bônus da pós: a lista public.bonus_emails é do projeto arco-bonus (mesmo banco), que tem o painel
-- para incluir e remover alunos. Quem está nela usa o app de graça por 6 meses.
drop table if exists public.bonus; -- versão inicial, nunca usada

alter table public.assinaturas enable row level security;
alter table public.cobranca_config enable row level security;
revoke all on public.assinaturas, public.cobranca_config from anon, authenticated;

create or replace function public.meu_acesso()
returns table (situacao text, ate timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  a public.assinaturas;
  fim timestamptz;
  fim_bonus timestamptz;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  select * into a from public.assinaturas s where s.user_id = auth.uid();
  if a.status = 'cortesia' then
    return query select 'cortesia'::text, null::timestamptz;
    return;
  end if;
  -- 3 dias de folga para o aviso de renovação chegar.
  if a.status in ('active', 'trialing', 'past_due') and a.valido_ate + interval '3 days' > now() then
    return query select 'assinante'::text, a.valido_ate + interval '3 days';
    return;
  end if;
  select greatest(u.created_at, c.inicio) + interval '7 days' into fim
    from auth.users u, public.cobranca_config c where u.id = auth.uid();
  -- Conta a partir do que vier por último: conta criada, inclusão na lista ou início da cobrança.
  select greatest(u.created_at, b.criado_em, c.inicio) + interval '6 months' into fim_bonus
    from auth.users u join public.bonus_emails b on b.email = lower(u.email), public.cobranca_config c
    where u.id = auth.uid();
  if fim_bonus > now() then
    return query select 'bonus'::text, fim_bonus;
    return;
  end if;
  return query select case when fim > now() then 'teste' else 'vencido' end, fim;
end $$;

revoke all on function public.meu_acesso() from public, anon;
grant execute on function public.meu_acesso() to authenticated;

-- Excluir a conta não cancela a cobrança no Stripe: exige cancelar antes.
create or replace function public.excluir_minha_conta() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  if exists (
    select 1 from public.assinaturas s
    where s.user_id = auth.uid() and s.status in ('active', 'trialing', 'past_due') and not s.cancela_no_fim
  ) then
    raise exception 'Cancele a assinatura antes de excluir a conta.';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
