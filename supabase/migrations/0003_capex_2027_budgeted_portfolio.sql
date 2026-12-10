-- Carteira isolada: Projetos Orçados (CAPEX 2027)
-- 100% aditivo: não altera tabelas existentes do Orçamento Industrial nem capex_2027_projects.

create table if not exists public.capex_2027_budgeted_projects (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  launched boolean not null default false,
  factory text not null default 'A DEFINIR',
  area_original text not null default '',
  area_normalized text not null default 'SEM ÁREA DEFINIDA',
  category text not null default 'Outros',
  title text not null,
  justification text not null default '',
  priority smallint not null default 3 check (priority between 1 and 3),
  status text not null default 'Em estudo' check (status in ('Em estudo', 'Em cotação', 'Para aprovação', 'Aprovado')),
  owner text not null default '',
  forecast_month text not null default '',
  estimated_value numeric(16,2) not null default 0 check (estimated_value >= 0),
  approved_value numeric(16,2) check (approved_value is null or approved_value >= 0),
  q1_value numeric(16,2) check (q1_value is null or q1_value >= 0),
  q2_value numeric(16,2) check (q2_value is null or q2_value >= 0),
  q3_value numeric(16,2) check (q3_value is null or q3_value >= 0),
  q4_value numeric(16,2) check (q4_value is null or q4_value >= 0),
  notes text not null default '',
  has_missing_estimate boolean not null default false,
  excluded_from_totals boolean not null default false,
  is_active boolean not null default true,
  updated_by uuid references public.capex_2027_users(id) on delete set null,
  updated_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_capex_2027_budgeted_prio_factory
  on public.capex_2027_budgeted_projects (priority, factory);

alter table public.capex_2027_budgeted_projects enable row level security;

revoke all on table public.capex_2027_budgeted_projects from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'capex_2027_budgeted_projects'
      and policyname = 'deny_all_direct'
  ) then
    execute 'create policy deny_all_direct on public.capex_2027_budgeted_projects as restrictive for all to anon, authenticated using (false) with check (false)';
  end if;
end $$;

create or replace function public.capex_2027_budget_rpc_list_projects(p_secret text)
returns setof public.capex_2027_budgeted_projects
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);

  return query
  select p.*
  from public.capex_2027_budgeted_projects p
  where p.is_active = true
  order by p.priority asc, p.estimated_value desc, p.code asc;
end;
$$;

create or replace function public.capex_2027_budget_rpc_upsert_project(
  p_secret text,
  p_payload jsonb,
  p_actor_user_id uuid default null,
  p_actor_name text default null
)
returns public.capex_2027_budgeted_projects
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_saved public.capex_2027_budgeted_projects;
  v_prio smallint;
begin
  perform private.verify_capex_2027_secret(p_secret);

  v_prio := least(greatest(coalesce((p_payload->>'priority')::smallint, 3), 1), 3);

  insert into public.capex_2027_budgeted_projects (
    code,
    launched,
    factory,
    area_original,
    area_normalized,
    category,
    title,
    justification,
    priority,
    status,
    owner,
    forecast_month,
    estimated_value,
    approved_value,
    q1_value,
    q2_value,
    q3_value,
    q4_value,
    notes,
    has_missing_estimate,
    excluded_from_totals,
    is_active,
    updated_by,
    updated_by_name,
    updated_at
  )
  values (
    upper(trim(p_payload->>'id')),
    coalesce((p_payload->>'launched')::boolean, false),
    coalesce(nullif(upper(trim(p_payload->>'factory')), ''), 'A DEFINIR'),
    coalesce(p_payload->>'areaOriginal', ''),
    coalesce(nullif(trim(p_payload->>'areaNormalized'), ''), 'SEM ÁREA DEFINIDA'),
    coalesce(nullif(trim(p_payload->>'category'), ''), 'Outros'),
    trim(p_payload->>'title'),
    coalesce(p_payload->>'justification', ''),
    v_prio,
    coalesce(nullif(trim(p_payload->>'status'), ''), 'Em estudo'),
    coalesce(trim(p_payload->>'owner'), ''),
    coalesce(trim(p_payload->>'forecastMonth'), ''),
    coalesce((p_payload->>'estimatedValue')::numeric, 0),
    case when nullif(trim(p_payload->>'approvedValue'), '') is null then null else (p_payload->>'approvedValue')::numeric end,
    case when nullif(trim(p_payload->>'q1Value'), '') is null then null else (p_payload->>'q1Value')::numeric end,
    case when nullif(trim(p_payload->>'q2Value'), '') is null then null else (p_payload->>'q2Value')::numeric end,
    case when nullif(trim(p_payload->>'q3Value'), '') is null then null else (p_payload->>'q3Value')::numeric end,
    case when nullif(trim(p_payload->>'q4Value'), '') is null then null else (p_payload->>'q4Value')::numeric end,
    coalesce(p_payload->>'notes', ''),
    coalesce((p_payload->>'hasMissingEstimate')::boolean, false),
    coalesce((p_payload->>'excludedFromTotals')::boolean, false),
    true,
    p_actor_user_id,
    nullif(trim(p_actor_name), ''),
    now()
  )
  on conflict (code) do update
  set launched = excluded.launched,
      factory = excluded.factory,
      area_original = excluded.area_original,
      area_normalized = excluded.area_normalized,
      category = excluded.category,
      title = excluded.title,
      justification = excluded.justification,
      priority = excluded.priority,
      status = excluded.status,
      owner = excluded.owner,
      forecast_month = excluded.forecast_month,
      estimated_value = excluded.estimated_value,
      approved_value = excluded.approved_value,
      q1_value = excluded.q1_value,
      q2_value = excluded.q2_value,
      q3_value = excluded.q3_value,
      q4_value = excluded.q4_value,
      notes = excluded.notes,
      has_missing_estimate = excluded.has_missing_estimate,
      excluded_from_totals = excluded.excluded_from_totals,
      is_active = true,
      updated_by = excluded.updated_by,
      updated_by_name = excluded.updated_by_name,
      updated_at = now()
  returning * into v_saved;

  return v_saved;
end;
$$;

create or replace function public.capex_2027_budget_rpc_delete_project(
  p_secret text,
  p_code text,
  p_actor_user_id uuid default null,
  p_actor_name text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_count integer;
begin
  perform private.verify_capex_2027_secret(p_secret);

  update public.capex_2027_budgeted_projects
  set is_active = false,
      updated_by = p_actor_user_id,
      updated_by_name = nullif(trim(p_actor_name), ''),
      updated_at = now()
  where upper(code) = upper(trim(p_code)) and is_active = true;

  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;

create or replace function public.capex_2027_budget_rpc_bulk_import_projects(
  p_secret text,
  p_rows jsonb,
  p_mode text default 'replace',
  p_actor_user_id uuid default null,
  p_actor_name text default null
)
returns setof public.capex_2027_budgeted_projects
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_row jsonb;
  v_saved public.capex_2027_budgeted_projects;
begin
  perform private.verify_capex_2027_secret(p_secret);

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Invalid import payload';
  end if;

  if coalesce(p_mode, 'replace') = 'replace' then
    update public.capex_2027_budgeted_projects
    set is_active = false,
        updated_by = p_actor_user_id,
        updated_by_name = nullif(trim(p_actor_name), ''),
        updated_at = now()
    where is_active = true;
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_saved := public.capex_2027_budget_rpc_upsert_project(
      p_secret,
      v_row,
      p_actor_user_id,
      p_actor_name
    );
    return next v_saved;
  end loop;
  return;
end;
$$;

create or replace function public.capex_2027_budget_rpc_restore_all_excluded(
  p_secret text,
  p_actor_user_id uuid default null,
  p_actor_name text default null
)
returns integer
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_count integer;
begin
  perform private.verify_capex_2027_secret(p_secret);

  update public.capex_2027_budgeted_projects
  set excluded_from_totals = false,
      updated_by = p_actor_user_id,
      updated_by_name = nullif(trim(p_actor_name), ''),
      updated_at = now()
  where excluded_from_totals = true and is_active = true;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.capex_2027_budget_rpc_list_projects(text) from public, anon, authenticated;
revoke all on function public.capex_2027_budget_rpc_upsert_project(text, jsonb, uuid, text) from public, anon, authenticated;
revoke all on function public.capex_2027_budget_rpc_delete_project(text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.capex_2027_budget_rpc_bulk_import_projects(text, jsonb, text, uuid, text) from public, anon, authenticated;
revoke all on function public.capex_2027_budget_rpc_restore_all_excluded(text, uuid, text) from public, anon, authenticated;

grant execute on function public.capex_2027_budget_rpc_list_projects(text) to anon, service_role;
grant execute on function public.capex_2027_budget_rpc_upsert_project(text, jsonb, uuid, text) to anon, service_role;
grant execute on function public.capex_2027_budget_rpc_delete_project(text, text, uuid, text) to anon, service_role;
grant execute on function public.capex_2027_budget_rpc_bulk_import_projects(text, jsonb, text, uuid, text) to anon, service_role;
grant execute on function public.capex_2027_budget_rpc_restore_all_excluded(text, uuid, text) to anon, service_role;
