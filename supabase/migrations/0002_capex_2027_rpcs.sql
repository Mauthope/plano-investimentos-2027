-- RPCs isoladas do Plano de Investimentos 2027 (CAPEX)
-- Protegidas por segredo de servidor dedicado ('capex_2027_secret') em private.server_secrets.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.server_secrets (
  key text primary key,
  secret_hash text not null,
  updated_at timestamptz not null default now()
);

create table if not exists private.rate_limits (
  bucket_key text primary key,
  hits integer not null default 1,
  reset_at timestamptz not null
);

revoke all on table private.server_secrets from public, anon, authenticated;
revoke all on table private.rate_limits from public, anon, authenticated;

create or replace function private.verify_capex_2027_secret(p_secret text)
returns void
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_expected text;
  v_given text;
  v_diff integer := 0;
  i integer;
begin
  if p_secret is null or length(p_secret) < 32 then
    raise exception 'Unauthorized' using errcode = '28000';
  end if;

  select secret_hash into v_expected
  from private.server_secrets
  where key = 'capex_2027_secret';

  if v_expected is null then
    raise exception 'CAPEX server secret not initialized' using errcode = '28000';
  end if;

  v_given := encode(extensions.digest(convert_to(p_secret, 'UTF8'), 'sha256'), 'hex');
  if length(v_given) <> 64 or length(v_expected) <> 64 then
    raise exception 'Unauthorized' using errcode = '28000';
  end if;

  for i in 1..64 loop
    v_diff := v_diff | (ascii(substr(v_given, i, 1)) # ascii(substr(v_expected, i, 1)));
  end loop;

  if v_diff <> 0 then
    raise exception 'Unauthorized' using errcode = '28000';
  end if;
end;
$$;

revoke all on function private.verify_capex_2027_secret(text) from public, anon, authenticated;

-- 1. Autenticação e Gestão de Usuários
create or replace function public.capex_2027_rpc_get_user_for_login(
  p_secret text,
  p_username text
)
returns table (
  id uuid,
  username text,
  display_name text,
  role text,
  password_hash text,
  is_active boolean,
  session_version integer
)
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);
  return query
  select u.id, u.username, u.display_name, u.role, u.password_hash, u.is_active, u.session_version
  from public.capex_2027_users u
  where lower(u.username) = lower(trim(p_username))
  limit 1;
end;
$$;

create or replace function public.capex_2027_rpc_list_users(p_secret text)
returns table (
  id uuid,
  username text,
  display_name text,
  role text,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);
  return query
  select u.id, u.username, u.display_name, u.role, u.is_active, u.created_at, u.updated_at
  from public.capex_2027_users u
  order by case u.role when 'director' then 1 when 'editor' then 2 else 3 end, u.username asc;
end;
$$;

create or replace function public.capex_2027_rpc_create_user(
  p_secret text,
  p_username text,
  p_display_name text,
  p_role text,
  p_password_hash text
)
returns table (
  id uuid,
  username text,
  display_name text,
  role text,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);
  return query
  insert into public.capex_2027_users (username, display_name, role, password_hash)
  values (lower(trim(p_username)), trim(p_display_name), p_role, p_password_hash)
  returning
    capex_2027_users.id,
    capex_2027_users.username,
    capex_2027_users.display_name,
    capex_2027_users.role,
    capex_2027_users.is_active,
    capex_2027_users.created_at,
    capex_2027_users.updated_at;
end;
$$;

create or replace function public.capex_2027_rpc_update_user(
  p_secret text,
  p_user_id uuid,
  p_display_name text default null,
  p_role text default null,
  p_is_active boolean default null,
  p_password_hash text default null
)
returns table (
  id uuid,
  username text,
  display_name text,
  role text,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);

  update public.capex_2027_users
  set display_name = coalesce(nullif(trim(p_display_name), ''), display_name),
      role = coalesce(nullif(p_role, ''), role),
      is_active = coalesce(p_is_active, is_active),
      password_hash = coalesce(nullif(p_password_hash, ''), password_hash),
      session_version = case
        when p_is_active = false or nullif(p_password_hash, '') is not null then session_version + 1
        else session_version
      end,
      updated_at = now()
  where capex_2027_users.id = p_user_id;

  if p_is_active = false or nullif(p_password_hash, '') is not null then
    update public.capex_2027_sessions
    set revoked_at = now()
    where user_id = p_user_id and revoked_at is null;
  end if;

  return query
  select u.id, u.username, u.display_name, u.role, u.is_active, u.created_at, u.updated_at
  from public.capex_2027_users u
  where u.id = p_user_id;
end;
$$;

create or replace function public.capex_2027_rpc_rotate_user_password(
  p_secret text,
  p_user_id uuid,
  p_password_hash text
)
returns integer
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_new_version integer;
begin
  perform private.verify_capex_2027_secret(p_secret);

  update public.capex_2027_users
  set password_hash = p_password_hash,
      session_version = session_version + 1,
      updated_at = now()
  where id = p_user_id and is_active = true
  returning session_version into v_new_version;

  if v_new_version is null then
    return null;
  end if;

  update public.capex_2027_sessions
  set revoked_at = now()
  where user_id = p_user_id and revoked_at is null;

  return v_new_version;
end;
$$;

-- 2. Sessões e Rate Limiting
create or replace function public.capex_2027_rpc_create_session(
  p_secret text,
  p_jti uuid,
  p_user_id uuid,
  p_session_version integer,
  p_expires_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);

  update public.capex_2027_sessions
  set revoked_at = expires_at
  where user_id = p_user_id and revoked_at is null and expires_at <= now();

  insert into public.capex_2027_sessions (jti, user_id, session_version, expires_at)
  values (p_jti, p_user_id, p_session_version, p_expires_at);
end;
$$;

create or replace function public.capex_2027_rpc_validate_session(
  p_secret text,
  p_jti uuid,
  p_user_id uuid,
  p_session_version integer
)
returns table (
  id uuid,
  username text,
  display_name text,
  role text,
  session_version integer
)
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);

  return query
  select u.id, u.username, u.display_name, u.role, u.session_version
  from public.capex_2027_sessions s
  join public.capex_2027_users u on u.id = s.user_id
  where s.jti = p_jti
    and s.user_id = p_user_id
    and s.revoked_at is null
    and s.expires_at > now()
    and u.is_active = true
    and u.session_version = p_session_version
    and s.session_version = p_session_version
  limit 1;
end;
$$;

create or replace function public.capex_2027_rpc_revoke_session(
  p_secret text,
  p_jti uuid
)
returns void
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);

  update public.capex_2027_sessions
  set revoked_at = now()
  where jti = p_jti and revoked_at is null;
end;
$$;

create or replace function public.capex_2027_rpc_check_rate_limit(
  p_secret text,
  p_bucket_key text,
  p_max_hits integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_hits integer;
  v_reset_at timestamptz;
begin
  perform private.verify_capex_2027_secret(p_secret);

  insert into private.rate_limits as rl (bucket_key, hits, reset_at)
  values ('capex2027:' || p_bucket_key, 1, v_now + make_interval(secs => p_window_seconds))
  on conflict (bucket_key) do update
  set hits = case when rl.reset_at <= v_now then 1 else rl.hits + 1 end,
      reset_at = case when rl.reset_at <= v_now then v_now + make_interval(secs => p_window_seconds) else rl.reset_at end
  returning rl.hits, rl.reset_at into v_hits, v_reset_at;

  return query
  select
    (v_hits <= p_max_hits),
    greatest(p_max_hits - v_hits, 0),
    greatest(ceil(extract(epoch from (v_reset_at - v_now)))::integer, 1);
end;
$$;

create or replace function public.capex_2027_rpc_clear_rate_limit(
  p_secret text,
  p_bucket_key text
)
returns void
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);

  update private.rate_limits
  set hits = 0,
      reset_at = now()
  where bucket_key = 'capex2027:' || p_bucket_key;
end;
$$;

-- 3. Auditoria de Atividades
create or replace function public.capex_2027_rpc_write_audit_log(
  p_secret text,
  p_actor_user_id uuid,
  p_actor_username text,
  p_actor_display_name text,
  p_action text,
  p_target_type text,
  p_target_id text,
  p_ip_hash text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);

  insert into public.capex_2027_audit_logs (
    actor_user_id,
    actor_username,
    actor_display_name,
    action,
    target_type,
    target_id,
    ip_hash,
    metadata
  )
  values (
    p_actor_user_id,
    p_actor_username,
    p_actor_display_name,
    p_action,
    p_target_type,
    p_target_id,
    p_ip_hash,
    coalesce(p_metadata, '{}'::jsonb)
  );
end;
$$;

create or replace function public.capex_2027_rpc_list_audit_logs(
  p_secret text,
  p_limit integer default 100
)
returns setof public.capex_2027_audit_logs
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);

  return query
  select l.*
  from public.capex_2027_audit_logs l
  order by l.created_at desc
  limit least(greatest(coalesce(p_limit, 100), 1), 300);
end;
$$;

-- 4. Projetos de Investimento (CAPEX 2027)
create or replace function public.capex_2027_rpc_list_projects(p_secret text)
returns setof public.capex_2027_projects
language plpgsql
security definer
set search_path = public, private, extensions
as $$
begin
  perform private.verify_capex_2027_secret(p_secret);

  return query
  select p.*
  from public.capex_2027_projects p
  where p.is_active = true
  order by p.priority asc, p.estimated_value desc, p.code asc;
end;
$$;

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
begin
  perform private.verify_capex_2027_secret(p_secret);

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
    (p_payload->>'priority')::smallint,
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

create or replace function public.capex_2027_rpc_delete_project(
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

  update public.capex_2027_projects
  set is_active = false,
      updated_by = p_actor_user_id,
      updated_by_name = nullif(trim(p_actor_name), ''),
      updated_at = now()
  where upper(code) = upper(trim(p_code)) and is_active = true;

  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;

create or replace function public.capex_2027_rpc_bulk_import_projects(
  p_secret text,
  p_rows jsonb,
  p_mode text default 'replace',
  p_actor_user_id uuid default null,
  p_actor_name text default null
)
returns setof public.capex_2027_projects
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_row jsonb;
  v_saved public.capex_2027_projects;
begin
  perform private.verify_capex_2027_secret(p_secret);

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Invalid import payload';
  end if;

  if coalesce(p_mode, 'replace') = 'replace' then
    update public.capex_2027_projects
    set is_active = false,
        updated_by = p_actor_user_id,
        updated_by_name = nullif(trim(p_actor_name), ''),
        updated_at = now()
    where is_active = true;
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_saved := public.capex_2027_rpc_upsert_project(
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

create or replace function public.capex_2027_rpc_restore_all_excluded(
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

  update public.capex_2027_projects
  set excluded_from_totals = false,
      updated_by = p_actor_user_id,
      updated_by_name = nullif(trim(p_actor_name), ''),
      updated_at = now()
  where excluded_from_totals = true and is_active = true;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Permissões estritas nas funções CAPEX 2027
revoke all on function public.capex_2027_rpc_get_user_for_login(text, text) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_list_users(text) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_create_user(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_update_user(text, uuid, text, text, boolean, text) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_rotate_user_password(text, uuid, text) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_create_session(text, uuid, uuid, integer, timestamptz) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_validate_session(text, uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_revoke_session(text, uuid) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_check_rate_limit(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_clear_rate_limit(text, text) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_write_audit_log(text, uuid, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_list_audit_logs(text, integer) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_list_projects(text) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_upsert_project(text, jsonb, uuid, text) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_delete_project(text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_bulk_import_projects(text, jsonb, text, uuid, text) from public, anon, authenticated;
revoke all on function public.capex_2027_rpc_restore_all_excluded(text, uuid, text) from public, anon, authenticated;

grant execute on function public.capex_2027_rpc_get_user_for_login(text, text) to anon, service_role;
grant execute on function public.capex_2027_rpc_list_users(text) to anon, service_role;
grant execute on function public.capex_2027_rpc_create_user(text, text, text, text, text) to anon, service_role;
grant execute on function public.capex_2027_rpc_update_user(text, uuid, text, text, boolean, text) to anon, service_role;
grant execute on function public.capex_2027_rpc_rotate_user_password(text, uuid, text) to anon, service_role;
grant execute on function public.capex_2027_rpc_create_session(text, uuid, uuid, integer, timestamptz) to anon, service_role;
grant execute on function public.capex_2027_rpc_validate_session(text, uuid, uuid, integer) to anon, service_role;
grant execute on function public.capex_2027_rpc_revoke_session(text, uuid) to anon, service_role;
grant execute on function public.capex_2027_rpc_check_rate_limit(text, text, integer, integer) to anon, service_role;
grant execute on function public.capex_2027_rpc_clear_rate_limit(text, text) to anon, service_role;
grant execute on function public.capex_2027_rpc_write_audit_log(text, uuid, text, text, text, text, text, text, jsonb) to anon, service_role;
grant execute on function public.capex_2027_rpc_list_audit_logs(text, integer) to anon, service_role;
grant execute on function public.capex_2027_rpc_list_projects(text) to anon, service_role;
grant execute on function public.capex_2027_rpc_upsert_project(text, jsonb, uuid, text) to anon, service_role;
grant execute on function public.capex_2027_rpc_delete_project(text, text, uuid, text) to anon, service_role;
grant execute on function public.capex_2027_rpc_bulk_import_projects(text, jsonb, text, uuid, text) to anon, service_role;
grant execute on function public.capex_2027_rpc_restore_all_excluded(text, uuid, text) to anon, service_role;
