import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { dbListAuditLogs } from "@/lib/supabase/server";
import { safeErrorLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "director") {
    return NextResponse.json(
      { error: "Histórico restrito à Diretoria." },
      { status: 403 }
    );
  }

  try {
    const logs = await dbListAuditLogs(120);
    return NextResponse.json({ logs });
  } catch (err) {
    safeErrorLog("audit_logs", err);
    return NextResponse.json(
      { error: "Falha ao carregar histórico de atividades." },
      { status: 500 }
    );
  }
}
