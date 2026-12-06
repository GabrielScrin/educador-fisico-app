-- Aluno responde o índice de bem-estar (prontidão, etapa 05) no próprio celular.
-- O índice é calculado aqui (soma dos 6 itens ÷ 30) para o aluno não poder gravar um valor qualquer.
-- Uma resposta por dia: responder de novo no mesmo dia atualiza a anterior.

create or replace function public.registrar_meu_bem_estar(p_data date, p_pontos jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_cliente public.clientes;
  v_item text;
  v_ponto int;
  v_soma int := 0;
  v_indice int;
  v_existente uuid;
begin
  select * into v_cliente from public.clientes where aluno_id = auth.uid() limit 1;
  if not found then raise exception 'Conta sem cliente vinculado'; end if;
  if p_data is null or p_data > current_date + 1 or p_data < current_date - 1 then
    raise exception 'Data inválida';
  end if;
  foreach v_item in array array['fadiga','recuperacao','estresse','humor','dor','sono'] loop
    v_ponto := (p_pontos ->> v_item)::int;
    if v_ponto is null or v_ponto < 1 or v_ponto > 5 then raise exception 'Responda todos os itens (1 a 5)'; end if;
    v_soma := v_soma + v_ponto;
  end loop;
  v_indice := round(v_soma * 100.0 / 30);

  select id into v_existente from public.prontidoes
    where cliente_id = v_cliente.id and tipo = 'bem_estar' and data = p_data and dados ->> 'origem' = 'aluno'
    order by criado_em desc limit 1;
  if v_existente is not null then
    update public.prontidoes set valor = v_indice, atualizado_em = now(),
      dados = p_pontos || jsonb_build_object('origem', 'aluno') where id = v_existente;
  else
    insert into public.prontidoes (educador_id, cliente_id, data, tipo, valor, dados)
      values (v_cliente.educador_id, v_cliente.id, p_data, 'bem_estar', v_indice,
              p_pontos || jsonb_build_object('origem', 'aluno'));
  end if;
  return v_indice;
end $$;

revoke all on function public.registrar_meu_bem_estar(date, jsonb) from public, anon;
grant execute on function public.registrar_meu_bem_estar(date, jsonb) to authenticated;
