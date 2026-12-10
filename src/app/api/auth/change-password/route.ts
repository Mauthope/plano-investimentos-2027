import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  buildSessionCookieConfig,
  createSessionToken,
  getCurrentSessionMeta,
  SESSION_TTL_SECONDS,
} from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  dbCreateSession,
  dbGetUserByUsername,
  dbRotateUserPassword,
  dbWriteAuditLog,
} from "@/lib/supabase/server";
import { getServerEnv } from "@/lib/env";
import {
  assertSameOrigin,
  getClientIpHash,
  safeErrorLog,
} from "@/lib/security/http";
import { validateStrongPassword } from "@/lib/security/validation";

const schema = z.object({
  currentPassword: z.string().min(1, "Informe a senha atual"),
  newPassword: z.string().min(6, "A nova senha deve ter ao menos 6 caracteres"),
});

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { error: "Origem não autorizada." },
      { status: 403 }
    );
  }

  const meta = await getCurrentSessionMeta();
  if (!meta) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Dados inválidos." },
      { status: 400 }
    );
  }

  const strengthError = validateStrongPassword(parsed.data.newPassword);
  if (strengthError) {
    return NextResponse.json({ error: strengthError }, { status: 400 });
  }

  try {
    const dbUser = await dbGetUserByUsername(meta.user.username);
    if (
      !dbUser ||
      !verifyPassword(parsed.data.currentPassword, dbUser.password_hash)
    ) {
      return NextResponse.json(
        { error: "Senha atual incorreta." },
        { status: 401 }
      );
    }

    const newHash = hashPassword(parsed.data.newPassword);
    const newVersion = await dbRotateUserPassword(dbUser.id, newHash);
    if (!newVersion) {
      return NextResponse.json(
        { error: "Não foi possível atualizar a senha." },
        { status: 500 }
      );
    }

    const newJti = randomUUID();
    const expiresAt = new Date(
      Date.now() + SESSION_TTL_SECONDS * 1000
    ).toISOString();
    await dbCreateSession({
      jti: newJti,
      userId: dbUser.id,
      sessionVersion: newVersion,
      expiresAt,
    });

    await dbWriteAuditLog({
      actorUserId: meta.user.userId,
      actorUsername: meta.user.username,
      actorDisplayName: meta.user.displayName,
      action: "auth.password_changed",
      targetType: "user",
      targetId: dbUser.id,
      ipHash: getClientIpHash(request),
    });

    const { SESSION_SECRET } = getServerEnv();
    const token = createSessionToken(meta.user, SESSION_SECRET, {
      jti: newJti,
      sessionVersion: newVersion,
    });
    const response = NextResponse.json({ ok: true });
    response.cookies.set(buildSessionCookieConfig(token));
    return response;
  } catch (err) {
    safeErrorLog("change_password", err);
    return NextResponse.json(
      { error: "Falha ao alterar senha." },
      { status: 500 }
    );
  }
}
