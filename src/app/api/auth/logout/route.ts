import { NextRequest, NextResponse } from "next/server";
import {
  buildClearSessionCookieConfig,
  getCurrentSessionMeta,
} from "@/lib/auth/session";
import { dbRevokeSession, dbWriteAuditLog } from "@/lib/supabase/server";
import {
  assertSameOrigin,
  getClientIpHash,
  safeErrorLog,
} from "@/lib/security/http";

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { error: "Origem não autorizada." },
      { status: 403 }
    );
  }

  try {
    const meta = await getCurrentSessionMeta();
    if (meta) {
      await dbRevokeSession(meta.jti);
      await dbWriteAuditLog({
        actorUserId: meta.user.userId,
        actorUsername: meta.user.username,
        actorDisplayName: meta.user.displayName,
        action: "auth.logout",
        targetType: "session",
        targetId: meta.jti,
        ipHash: getClientIpHash(request),
      });
    }
  } catch (err) {
    safeErrorLog("logout", err);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(buildClearSessionCookieConfig());
  return response;
}
