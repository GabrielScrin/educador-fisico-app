-- Exclusão da própria conta pelo app (LGPD).
-- Apagar o usuário basta: todas as tabelas referenciam auth.users com "on delete cascade"
-- (e clientes.aluno_id com "on delete set null", que desvincula o aluno excluído).
-- Só apaga quem está logado (auth.uid()); não recebe parâmetro de propósito.
-- Tokens de aplicativo conectado já são barrados por bloquear_acesso_oauth (20261210).

create or replace function public.excluir_minha_conta() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;
