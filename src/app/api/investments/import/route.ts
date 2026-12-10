import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/session";
import { investmentProjectSchema } from "@/lib/investments/csv-parser";
import {
  dbBulkImportProjects,
  dbWriteAuditLog,
} from "@/lib/supabase/server";
import {
  assertSameOrigin,
  getClientIpHash,
  safeErrorLog,
} from "@/lib/security/http";

const importSchema = z.object({
  portfolio: z.enum(["investment", "budgeted"]).default("investment"),
  mode: z.enum(["replace", "merge"]).default("replace"),
  source: z.enum(["csv", "json"]).default("csv"),
  projects: z
    .array(investmentProjectSchema)
    .min(1, "Informe ao menos 1 projeto para importar.")
    .max(500, "Limite de 500 projetos por importação."),
});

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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Payload inválido." },
      { status: 400 }
    );
  }

  try {
    const saved = await dbBulkImportProjects(
      parsed.data.projects,
      parsed.data.mode,
      session,
      parsed.data.portfolio
    );

    await dbWriteAuditLog({
      actorUserId: session.userId,
      actorUsername: session.username,
      actorDisplayName: session.displayName,
      action: "projects.imported",
      targetType: "portfolio",
      targetId: `${parsed.data.portfolio}:${parsed.data.source}`,
      ipHash: getClientIpHash(request),
      metadata: {
        portfolio: parsed.data.portfolio,
        mode: parsed.data.mode,
        count: saved.length,
      },
    });

    return NextResponse.json({ projects: saved, portfolio: parsed.data.portfolio });
  } catch (err) {
    safeErrorLog("bulk_import", err);
    return NextResponse.json(
      { error: "Falha ao importar projetos no Supabase." },
      { status: 500 }
    );
  }
}
