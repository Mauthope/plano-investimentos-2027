import { NextRequest, NextResponse } from "next/server";
import type { PortfolioKind } from "@/types/investment";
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

  let portfolio: PortfolioKind =
    request.nextUrl.searchParams.get("portfolio") === "budgeted"
      ? "budgeted"
      : "investment";
  try {
    const body = (await request.json()) as { portfolio?: unknown };
    if (body?.portfolio === "budgeted") portfolio = "budgeted";
  } catch {
    // Corpo vazio é permitido
  }

  try {
    const restoredCount = await dbRestoreAllExcluded(session, portfolio);

    await dbWriteAuditLog({
      actorUserId: session.userId,
      actorUsername: session.username,
      actorDisplayName: session.displayName,
      action: "projects.restore_excluded",
      targetType: "portfolio",
      targetId: portfolio,
      ipHash: getClientIpHash(request),
      metadata: { portfolio, restoredCount },
    });

    return NextResponse.json({ restoredCount, portfolio });
  } catch (err) {
    safeErrorLog("restore_excluded", err);
    return NextResponse.json(
      { error: "Falha ao reativar itens no Supabase." },
      { status: 500 }
    );
  }
}
