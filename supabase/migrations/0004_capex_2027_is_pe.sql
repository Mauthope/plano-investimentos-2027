-- Campo booleano PE (Projeto de Investimento PE) - 100% aditivo e com padrão false
alter table public.capex_2027_projects
  add column if not exists is_pe boolean not null default false;

alter table public.capex_2027_budgeted_projects
  add column if not exists is_pe boolean not null default false;

create or replace function public.capex_2027_rpc_upsert_project(
  p_secret text,
  p_payload jsonb,
  p_actor_user_id uuid default null,
  p_actor_name text default null
)
returns public.capex_2027_projects
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_saved public.capex_2027_projects;
  v_prio smallint;
begin
  perform private.verify_capex_2027_secret(p_secret);

  v_prio := least(greatest(coalesce((p_payload->>'priority')::smallint, 3), 1), 3);

  insert into public.capex_2027_projects (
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
    is_pe,
    is_active,
    updated_by,
    updated_by_name,
    updated_at
  )
  values (
    upper(trim(p_payload->>'id')),
    coalesce((p_payload->>'launched')::boolean, false),
    upper(trim(p_payload->>'factory')),
    coalesce(p_payload->>'areaOriginal', ''),
    coalesce(nullif(trim(p_payload->>'areaNormalized'), ''), upper(trim(p_payload->>'factory'))),
    coalesce(nullif(trim(p_payload->>'category'), ''), 'Outros'),
    trim(p_payload->>'title'),
    coalesce(p_payload->>'justification', ''),
    v_prio,
    p_payload->>'status',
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
    coalesce((p_payload->>'isPe')::boolean, false),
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
      is_pe = excluded.is_pe,
      is_active = true,
      updated_by = excluded.updated_by,
      updated_by_name = excluded.updated_by_name,
      updated_at = now()
  returning * into v_saved;

  return v_saved;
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
    is_pe,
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
    coalesce((p_payload->>'isPe')::boolean, false),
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
      is_pe = excluded.is_pe,
      is_active = true,
      updated_by = excluded.updated_by,
      updated_by_name = excluded.updated_by_name,
      updated_at = now()
  returning * into v_saved;

  return v_saved;
end;
$$;
