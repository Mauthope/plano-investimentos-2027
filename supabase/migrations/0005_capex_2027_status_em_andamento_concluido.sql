-- Novos status "Em andamento" e "Concluído" para Valor Proposto e Valor Contratado.
--
-- O que este script faz:
--   Amplia a regra de status aceitos nas duas tabelas deste painel:
--     public.capex_2027_projects           (Valor Proposto)
--     public.capex_2027_budgeted_projects  (Valor Contratado)
--   Antes: Em estudo, Em cotação, Para aprovação, Aprovado
--   Depois: os mesmos quatro + Em andamento, Concluído
--
-- O que este script NÃO faz:
--   - Não altera nem apaga nenhum projeto, valor ou status já registrado.
--   - Não toca em nenhuma outra tabela, função ou dado (inclusive do outro sistema
--     que usa este mesmo banco).
--
-- Travas de segurança:
--   - É um único comando: se qualquer passo falhar, nada é aplicado.
--   - Antes de mudar, confere que cada tabela tem exatamente uma regra de status
--     com os quatro valores atuais. Se encontrar algo diferente, para sem alterar nada.
--   - Se a tabela estiver ocupada por mais de 5 segundos, desiste sem alterar nada.

do $$
declare
  v_table text;
  v_rules text[];
  v_rule text;
  v_definition text;
  v_values text[];
begin
  perform set_config('lock_timeout', '5s', true);

  foreach v_table in array array['capex_2027_projects', 'capex_2027_budgeted_projects']
  loop
    -- Regras de status atuais da tabela (a tabela precisa existir em public)
    select array_agg(c.conname order by c.conname)
      into v_rules
      from pg_constraint c
     where c.conrelid = format('public.%I', v_table)::regclass
       and c.contype = 'c'
       and pg_get_constraintdef(c.oid) like '%status%';

    if coalesce(array_length(v_rules, 1), 0) <> 1 then
      raise exception
        'Tabela %: esperava 1 regra de status e encontrei %. Nada foi alterado.',
        v_table, coalesce(array_length(v_rules, 1), 0);
    end if;

    v_rule := v_rules[1];

    select pg_get_constraintdef(c.oid)
      into v_definition
      from pg_constraint c
     where c.conrelid = format('public.%I', v_table)::regclass
       and c.conname = v_rule;

    -- Os valores aceitos hoje precisam ser exatamente os 4 atuais
    -- (ou os 6, se este script já tiver rodado). Qualquer outro caso: para.
    select array_agg(m[1] order by m[1])
      into v_values
      from regexp_matches(v_definition, '''([^'']*)''', 'g') as m;

    if v_values is distinct from (
         select array_agg(s order by s)
           from unnest(array['Em estudo', 'Em cotação', 'Para aprovação', 'Aprovado']) as s
       )
       and v_values is distinct from (
         select array_agg(s order by s)
           from unnest(array['Em estudo', 'Em cotação', 'Para aprovação', 'Aprovado',
                             'Em andamento', 'Concluído']) as s
       ) then
      raise exception
        'Tabela %: a regra % não é a esperada (%). Nada foi alterado.',
        v_table, v_rule, v_definition;
    end if;

    -- Troca a regra mantendo o mesmo nome: os quatro status atuais + os dois novos
    execute format('alter table public.%I drop constraint %I', v_table, v_rule);
    execute format(
      'alter table public.%I add constraint %I check (status in (%L, %L, %L, %L, %L, %L))',
      v_table, v_rule,
      'Em estudo', 'Em cotação', 'Para aprovação', 'Aprovado',
      'Em andamento', 'Concluído'
    );

    raise notice 'Tabela %: regra % atualizada com Em andamento e Concluído.', v_table, v_rule;
  end loop;
end
$$;

-- Para desfazer (só funciona se nenhum projeto estiver em "Em andamento" ou "Concluído";
-- se estiver, o banco recusa e nada muda). Confirme antes os nomes das regras com a
-- consulta de conferência; os abaixo são os nomes padrão do Postgres.
--
-- do $$
-- begin
--   alter table public.capex_2027_projects drop constraint capex_2027_projects_status_check;
--   alter table public.capex_2027_projects add constraint capex_2027_projects_status_check
--     check (status in ('Em estudo', 'Em cotação', 'Para aprovação', 'Aprovado'));
--   alter table public.capex_2027_budgeted_projects drop constraint capex_2027_budgeted_projects_status_check;
--   alter table public.capex_2027_budgeted_projects add constraint capex_2027_budgeted_projects_status_check
--     check (status in ('Em estudo', 'Em cotação', 'Para aprovação', 'Aprovado'));
-- end
-- $$;
