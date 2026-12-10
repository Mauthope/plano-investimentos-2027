-- Schema isolado do Plano de Investimentos 2027 (CAPEX)
-- Nenhuma credencial ou dado sigiloso da planilha está contido neste arquivo.

create extension if not exists "pgcrypto";

-- 1. Usuários do sistema CAPEX 2027 (gestão simples controlada pela Diretoria)
create table if not exists public.capex_2027_users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  display_name text not null,
  role text not null default 'editor' check (role in ('director', 'editor', 'viewer')),
  password_hash text not null,
  is_active boolean not null default true,
  session_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Sessões revogáveis server-side
create table if not exists public.capex_2027_sessions (
  jti uuid primary key,
  user_id uuid not null references public.capex_2027_users(id) on delete cascade,
  session_version integer not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_capex_2027_sessions_user
  on public.capex_2027_sessions (user_id, expires_at);

-- 3. Trilha de auditoria e atividades de edição
create table if not exists public.capex_2027_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.capex_2027_users(id) on delete set null,
  actor_username text,
  actor_display_name text,
  action text not null,
  target_type text,
  target_id text,
  ip_hash text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_capex_2027_audit_created
  on public.capex_2027_audit_logs (created_at desc);

-- 4. Projetos / Lançamentos do Plano de Investimentos 2027
create table if not exists public.capex_2027_projects (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  launched boolean not null default false,
  factory text not null,
  area_original text not null default '',
  area_normalized text not null,
  category text not null,
  title text not null,
  justification text not null default '',
  priority smallint not null check (priority between 1 and 5),
  status text not null check (status in ('Em estudo', 'Em cotação', 'Para aprovação', 'Aprovado')),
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

create index if not exists idx_capex_2027_projects_prio_factory
  on public.capex_2027_projects (priority, factory);

-- Blindagem RLS: zero acesso direto via anon/authenticated; acesso exclusivo via RPCs protegidas
alter table public.capex_2027_users enable row level security;
alter table public.capex_2027_sessions enable row level security;
alter table public.capex_2027_audit_logs enable row level security;
alter table public.capex_2027_projects enable row level security;

revoke all on table public.capex_2027_users from public, anon, authenticated;
revoke all on table public.capex_2027_sessions from public, anon, authenticated;
revoke all on table public.capex_2027_audit_logs from public, anon, authenticated;
revoke all on table public.capex_2027_projects from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'capex_2027_users',
    'capex_2027_sessions',
    'capex_2027_audit_logs',
    'capex_2027_projects'
  ]
  loop
    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = t and policyname = 'deny_all_direct'
    ) then
      execute format(
        'create policy deny_all_direct on public.%I as restrictive for all to anon, authenticated using (false) with check (false)',
        t
      );
    end if;
  end loop;
end $$;
