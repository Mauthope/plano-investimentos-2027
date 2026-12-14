import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";
import { safeErrorLog } from "@/lib/security/http";
import type {
  AppUserRecord,
  AuditLogRecord,
  PublicUserRecord,
  SessionUser,
  UserRole,
} from "@/types/auth";
import type {
  InvestmentPriority,
  InvestmentProject,
  InvestmentStatus,
  PortfolioKind,
} from "@/types/investment";

let cachedClient: SupabaseClient | null = null;

function getSupabaseServerClient(): { client: SupabaseClient; secret: string } {
  const env = getServerEnv();
  if (!cachedClient) {
    cachedClient = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return { client: cachedClient, secret: env.APP_DB_SECRET };
}

function normalizeNullableNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

function normalizeProjectRow(raw: Record<string, unknown>): InvestmentProject {
  const prioNum = Number(raw.priority ?? 3);
  const priority: InvestmentPriority =
    prioNum === 1 ? 1 : prioNum === 2 ? 2 : 3;

  return {
    id: String(raw.code ?? ""),
    launched: Boolean(raw.launched),
    factory: String(raw.factory ?? ""),
    areaOriginal: String(raw.area_original ?? ""),
    areaNormalized: String(raw.area_normalized ?? ""),
    category: String(raw.category ?? "Outros"),
    title: String(raw.title ?? ""),
    justification: String(raw.justification ?? ""),
    priority,
    status: (raw.status as InvestmentStatus) || "Em estudo",
    owner: String(raw.owner ?? ""),
    forecastMonth: String(raw.forecast_month ?? ""),
    estimatedValue: Number(raw.estimated_value ?? 0),
    approvedValue: normalizeNullableNumber(raw.approved_value),
    q1Value: normalizeNullableNumber(raw.q1_value),
    q2Value: normalizeNullableNumber(raw.q2_value),
    q3Value: normalizeNullableNumber(raw.q3_value),
    q4Value: normalizeNullableNumber(raw.q4_value),
    notes: String(raw.notes ?? ""),
    hasMissingEstimate: Boolean(raw.has_missing_estimate),
    excludedFromTotals: Boolean(raw.excluded_from_totals),
    isPe: Boolean(raw.is_pe),
    updatedByName: raw.updated_by_name ? String(raw.updated_by_name) : null,
    updatedAt: raw.updated_at ? String(raw.updated_at) : undefined,
  };
}

function normalizePublicUser(raw: Record<string, unknown>): PublicUserRecord {
  return {
    id: String(raw.id),
    username: String(raw.username),
    displayName: String(raw.display_name),
    role: (raw.role as UserRole) || "editor",
    isActive: Boolean(raw.is_active),
    createdAt: String(raw.created_at ?? ""),
    updatedAt: String(raw.updated_at ?? ""),
  };
}

export async function dbGetUserByUsername(
  username: string
): Promise<AppUserRecord | null> {
  const { client, secret } = getSupabaseServerClient();
  const { data, error } = await client.rpc("capex_2027_rpc_get_user_for_login", {
    p_secret: secret,
    p_username: username,
  });

  if (error) throw new Error(`Erro ao consultar usuário: ${error.message}`);
  const row = Array.isArray(data)
    ? (data[0] as Record<string, unknown> | undefined)
    : null;
  if (!row) return null;

  return {
    id: String(row.id),
    username: String(row.username),
    display_name: String(row.display_name),
    role: row.role as UserRole,
    password_hash: String(row.password_hash),
    is_active: Boolean(row.is_active),
    session_version: Number(row.session_version ?? 1),
  };
}

export async function dbListUsers(): Promise<PublicUserRecord[]> {
  const { client, secret } = getSupabaseServerClient();
  const { data, error } = await client.rpc("capex_2027_rpc_list_users", {
    p_secret: secret,
  });

  if (error) throw new Error(`Erro ao listar usuários: ${error.message}`);
  return (Array.isArray(data) ? data : []).map((r) =>
    normalizePublicUser(r as Record<string, unknown>)
  );
}

export async function dbCreateUser(params: {
  username: string;
  displayName: string;
  role: UserRole;
  passwordHash: string;
}): Promise<PublicUserRecord> {
  const { client, secret } = getSupabaseServerClient();
  const { data, error } = await client.rpc("capex_2027_rpc_create_user", {
    p_secret: secret,
    p_username: params.username,
    p_display_name: params.displayName,
    p_role: params.role,
    p_password_hash: params.passwordHash,
  });

  if (error) throw new Error(`Erro ao criar usuário: ${error.message}`);
  const row = Array.isArray(data)
    ? (data[0] as Record<string, unknown> | undefined)
    : null;
  if (!row) throw new Error("Falha ao retornar usuário criado.");
  return normalizePublicUser(row);
}

export async function dbUpdateUser(params: {
  userId: string;
  displayName?: string;
  role?: UserRole;
  isActive?: boolean;
  passwordHash?: string;
}): Promise<PublicUserRecord | null> {
  const { client, secret } = getSupabaseServerClient();
  const { data, error } = await client.rpc("capex_2027_rpc_update_user", {
    p_secret: secret,
    p_user_id: params.userId,
    p_display_name: params.displayName ?? null,
    p_role: params.role ?? null,
    p_is_active: params.isActive ?? null,
    p_password_hash: params.passwordHash ?? null,
  });

  if (error) throw new Error(`Erro ao atualizar usuário: ${error.message}`);
  const row = Array.isArray(data)
    ? (data[0] as Record<string, unknown> | undefined)
    : null;
  return row ? normalizePublicUser(row) : null;
}

export async function dbRotateUserPassword(
  userId: string,
  passwordHash: string
): Promise<number | null> {
  const { client, secret } = getSupabaseServerClient();
  const { data, error } = await client.rpc(
    "capex_2027_rpc_rotate_user_password",
    {
      p_secret: secret,
      p_user_id: userId,
      p_password_hash: passwordHash,
    }
  );

  if (error) throw new Error(`Erro ao atualizar senha: ${error.message}`);
  return typeof data === "number" ? data : null;
}

export async function dbCreateSession(params: {
  jti: string;
  userId: string;
  sessionVersion: number;
  expiresAt: string;
}): Promise<void> {
  const { client, secret } = getSupabaseServerClient();
  const { error } = await client.rpc("capex_2027_rpc_create_session", {
    p_secret: secret,
    p_jti: params.jti,
    p_user_id: params.userId,
    p_session_version: params.sessionVersion,
    p_expires_at: params.expiresAt,
  });

  if (error) throw new Error(`Erro ao registrar sessão: ${error.message}`);
}

export async function dbValidateSession(params: {
  jti: string;
  userId: string;
  sessionVersion: number;
}): Promise<SessionUser | null> {
  const { client, secret } = getSupabaseServerClient();
  const { data, error } = await client.rpc("capex_2027_rpc_validate_session", {
    p_secret: secret,
    p_jti: params.jti,
    p_user_id: params.userId,
    p_session_version: params.sessionVersion,
  });

  if (error) throw new Error(`Erro ao validar sessão: ${error.message}`);
  const row = Array.isArray(data)
    ? (data[0] as Record<string, unknown> | undefined)
    : null;
  if (!row) return null;

  return {
    userId: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    role: row.role as UserRole,
  };
}

export async function dbRevokeSession(jti: string): Promise<void> {
  const { client, secret } = getSupabaseServerClient();
  const { error } = await client.rpc("capex_2027_rpc_revoke_session", {
    p_secret: secret,
    p_jti: jti,
  });

  if (error) throw new Error(`Erro ao revogar sessão: ${error.message}`);
}

export async function dbCheckRateLimit(params: {
  bucketKey: string;
  maxHits: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const { client, secret } = getSupabaseServerClient();
  const { data, error } = await client.rpc("capex_2027_rpc_check_rate_limit", {
    p_secret: secret,
    p_bucket_key: params.bucketKey,
    p_max_hits: params.maxHits,
    p_window_seconds: params.windowSeconds,
  });

  if (error) throw new Error(`Erro ao verificar limite de taxa: ${error.message}`);
  const row = Array.isArray(data)
    ? (data[0] as Record<string, unknown> | undefined)
    : null;
  if (!row) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: params.windowSeconds,
    };
  }

  return {
    allowed: Boolean(row.allowed),
    remaining: Number(row.remaining ?? 0),
    retryAfterSeconds: Math.max(
      1,
      Number(row.retry_after_seconds ?? params.windowSeconds)
    ),
  };
}

export async function dbClearRateLimit(bucketKey: string): Promise<void> {
  const { client, secret } = getSupabaseServerClient();
  const { error } = await client.rpc("capex_2027_rpc_clear_rate_limit", {
    p_secret: secret,
    p_bucket_key: bucketKey,
  });

  if (error) {
    safeErrorLog("clear_rate_limit", error);
  }
}

export async function dbWriteAuditLog(params: {
  actorUserId?: string | null;
  actorUsername?: string | null;
  actorDisplayName?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  ipHash?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const { client, secret } = getSupabaseServerClient();
    const { error } = await client.rpc("capex_2027_rpc_write_audit_log", {
      p_secret: secret,
      p_actor_user_id: params.actorUserId ?? null,
      p_actor_username: params.actorUsername ?? null,
      p_actor_display_name: params.actorDisplayName ?? null,
      p_action: params.action,
      p_target_type: params.targetType ?? null,
      p_target_id: params.targetId ?? null,
      p_ip_hash: params.ipHash ?? null,
      p_metadata: params.metadata ?? {},
    });
    if (error) safeErrorLog("audit_log", error);
  } catch (err) {
    safeErrorLog("audit_log", err);
  }
}

export async function dbListAuditLogs(limit = 100): Promise<AuditLogRecord[]> {
  const { client, secret } = getSupabaseServerClient();
  const { data, error } = await client.rpc("capex_2027_rpc_list_audit_logs", {
    p_secret: secret,
    p_limit: limit,
  });

  if (error) throw new Error(`Erro ao listar auditoria: ${error.message}`);
  return (Array.isArray(data) ? data : []).map((r) => {
    const row = r as Record<string, unknown>;
    return {
      id: String(row.id),
      actorUserId: row.actor_user_id ? String(row.actor_user_id) : null,
      actorUsername: row.actor_username ? String(row.actor_username) : null,
      actorDisplayName: row.actor_display_name
        ? String(row.actor_display_name)
        : null,
      action: String(row.action),
      targetType: row.target_type ? String(row.target_type) : null,
      targetId: row.target_id ? String(row.target_id) : null,
      metadata:
        row.metadata && typeof row.metadata === "object"
          ? (row.metadata as Record<string, unknown>)
          : {},
      createdAt: String(row.created_at ?? ""),
    };
  });
}

function getProjectRpcPrefix(portfolio: PortfolioKind): string {
  return portfolio === "budgeted" ? "capex_2027_budget_rpc" : "capex_2027_rpc";
}

export async function dbListProjects(
  portfolio: PortfolioKind = "investment"
): Promise<InvestmentProject[]> {
  const { client, secret } = getSupabaseServerClient();
  const rpc = `${getProjectRpcPrefix(portfolio)}_list_projects`;
  const { data, error } = await client.rpc(rpc, {
    p_secret: secret,
  });

  if (error) throw new Error(`Erro ao listar projetos: ${error.message}`);
  return (Array.isArray(data) ? data : []).map((r) =>
    normalizeProjectRow(r as Record<string, unknown>)
  );
}

export async function dbUpsertProject(
  project: InvestmentProject,
  actor: SessionUser,
  portfolio: PortfolioKind = "investment"
): Promise<InvestmentProject> {
  const { client, secret } = getSupabaseServerClient();
  const rpc = `${getProjectRpcPrefix(portfolio)}_upsert_project`;
  const { data, error } = await client.rpc(rpc, {
    p_secret: secret,
    p_payload: project,
    p_actor_user_id: actor.userId,
    p_actor_name: actor.displayName || actor.username,
  });

  if (error) throw new Error(`Erro ao salvar projeto: ${error.message}`);
  return normalizeProjectRow((data ?? {}) as Record<string, unknown>);
}

export async function dbDeleteProject(
  code: string,
  actor: SessionUser,
  portfolio: PortfolioKind = "investment"
): Promise<boolean> {
  const { client, secret } = getSupabaseServerClient();
  const rpc = `${getProjectRpcPrefix(portfolio)}_delete_project`;
  const { data, error } = await client.rpc(rpc, {
    p_secret: secret,
    p_code: code,
    p_actor_user_id: actor.userId,
    p_actor_name: actor.displayName || actor.username,
  });

  if (error) throw new Error(`Erro ao remover projeto: ${error.message}`);
  return Boolean(data);
}

export async function dbBulkImportProjects(
  projects: InvestmentProject[],
  mode: "replace" | "merge",
  actor: SessionUser,
  portfolio: PortfolioKind = "investment"
): Promise<InvestmentProject[]> {
  const { client, secret } = getSupabaseServerClient();
  const rpc = `${getProjectRpcPrefix(portfolio)}_bulk_import_projects`;
  const { data, error } = await client.rpc(rpc, {
    p_secret: secret,
    p_rows: projects,
    p_mode: mode,
    p_actor_user_id: actor.userId,
    p_actor_name: actor.displayName || actor.username,
  });

  if (error) throw new Error(`Erro ao importar projetos: ${error.message}`);
  return (Array.isArray(data) ? data : []).map((r) =>
    normalizeProjectRow(r as Record<string, unknown>)
  );
}

export async function dbRestoreAllExcluded(
  actor: SessionUser,
  portfolio: PortfolioKind = "investment"
): Promise<number> {
  const { client, secret } = getSupabaseServerClient();
  const rpc = `${getProjectRpcPrefix(portfolio)}_restore_all_excluded`;
  const { data, error } = await client.rpc(rpc, {
    p_secret: secret,
    p_actor_user_id: actor.userId,
    p_actor_name: actor.displayName || actor.username,
  });

  if (error) throw new Error(`Erro ao reativar itens: ${error.message}`);
  return typeof data === "number" ? data : 0;
}
