import { NextRequest, NextResponse } from "next/server";
import type { PortfolioKind } from "@/types/investment";
import { getCurrentSession } from "@/lib/auth/session";
import { buildBackupPayload } from "@/lib/investments/csv-parser";
import { dbListProjects } from "@/lib/supabase/server";
import { safeErrorLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const portfolio: PortfolioKind =
    request.nextUrl.searchParams.get("portfolio") === "budgeted"
      ? "budgeted"
      : "investment";

  try {
    const projects = await dbListProjects(portfolio);
    const payload = buildBackupPayload(projects, portfolio);
    const stamp = new Date().toISOString().slice(0, 10);
    const prefix =
      portfolio === "budgeted" ? "backup-contratados-2027" : "backup-proposto-investimentos-2027";

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${prefix}-${stamp}.json"`,
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
      },
    });
  } catch (err) {
    safeErrorLog("backup", err);
    return NextResponse.json(
      { error: "Falha ao gerar backup JSON." },
      { status: 500 }
    );
  }
}
