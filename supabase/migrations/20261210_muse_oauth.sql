-- Aplicativos conectados por OAuth (ex.: Meta Muse) recebem um token do próprio usuário.
-- Esse token tem a claim client_id e NÃO pode usar a API de dados: nem ler, nem gravar,
-- nem chamar funções (várias são security definer e passam por cima da RLS).
-- O Muse lê somente pelo servidor muse-mcp (supabase/functions/muse-mcp).

create or replace function public.bloquear_acesso_oauth()
returns void
language plpgsql
set search_path = ''
as $$
begin
  if (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'client_id') is not null then
    raise insufficient_privilege using message = 'Aplicativos conectados não acessam a API de dados.';
  end if;
end;
$$;

grant execute on function public.bloquear_acesso_oauth() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'public.bloquear_acesso_oauth';
notify pgrst, 'reload config';

-- Segunda barreira (vale também fora do PostgREST, como Realtime e GraphQL).
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('drop policy if exists sem_oauth on public.%I', t.tablename);
    execute format(
      'create policy sem_oauth on public.%I as restrictive for all to authenticated
         using ((select auth.jwt() ->> ''client_id'') is null)
         with check ((select auth.jwt() ->> ''client_id'') is null)',
      t.tablename);
  end loop;
end $$;
