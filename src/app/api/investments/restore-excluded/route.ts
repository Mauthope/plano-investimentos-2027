import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import {
  dbRestoreAllExcluded,
  dbWriteAuditLog,
} from "@/lib/supabase/server";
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

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role === "viewer") {
    return NextResponse.json(
      { error: "Seu perfil possui apenas permissão de visualização." },
      { status: 403 }
    );
  }

  try {
    const restoredCount = await dbRestoreAllExcluded(session);

    await dbWriteAuditLog({
      actorUserId: session.userId,
      actorUsername: session.username,
      actorDisplayName: session.displayName,
      action: "projects.restore_excluded",
      targetType: "portfolio",
      targetId: "all",
      ipHash: getClientIpHash(request),
      metadata: { restoredCount },
    });

    return NextResponse.json({ restoredCount });
  } catch (err) {
    safeErrorLog("restore_excluded", err);
    return NextResponse.json(
      { error: "Falha ao reativar itens no Supabase." },
      { status: 500 }
    );
  }
}
