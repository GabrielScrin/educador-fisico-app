-- Assinatura pela Hotmart (o Stripe fica para uma segunda etapa). Usa a mesma public.assinaturas.

alter table public.assinaturas add column if not exists hotmart_assinante text;
alter table public.assinaturas add column if not exists hotmart_transacao text;

-- Avisos recebidos, para conferir o que a Hotmart mandou. Só a função do servidor acessa.
create table if not exists public.hotmart_eventos (
  id bigint generated always as identity primary key,
  recebido_em timestamptz not null default now(),
  evento text,
  resultado text not null,
  dados jsonb not null
);
alter table public.hotmart_eventos enable row level security;
revoke all on public.hotmart_eventos from anon, authenticated;

create or replace function public.usuario_por_email(p_email text) returns uuid
language sql security definer set search_path = '' as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1
$$;
revoke all on function public.usuario_por_email(text) from public, anon, authenticated;
grant execute on function public.usuario_por_email(text) to service_role;
