import { NextRequest, NextResponse } from "next/server";
import type { PortfolioKind } from "@/types/investment";
import { getCurrentSession } from "@/lib/auth/session";
import { investmentProjectSchema } from "@/lib/investments/csv-parser";
import {
  dbDeleteProject,
  dbListProjects,
  dbUpsertProject,
  dbWriteAuditLog,
} from "@/lib/supabase/server";
import {
  assertSameOrigin,
  getClientIpHash,
  safeErrorLog,
} from "@/lib/security/http";

export const dynamic = "force-dynamic";

function parsePortfolio(raw: unknown): PortfolioKind {
  return raw === "budgeted" ? "budgeted" : "investment";
}

export async function GET(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const portfolio = parsePortfolio(request.nextUrl.searchParams.get("portfolio"));

  try {
    const projects = await dbListProjects(portfolio);
    return NextResponse.json({ projects, portfolio });
  } catch (err) {
    safeErrorLog("list_investments", err);
    return NextResponse.json(
      { error: "Falha ao carregar projetos do Supabase." },
      { status: 500 }
    );
  }
}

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

  const payload =
    body && typeof body === "object" && "project" in body
      ? (body as { project: unknown; isNew?: boolean; portfolio?: unknown }).project
      : body;
  const isNew =
    body && typeof body === "object" && "isNew" in body
      ? Boolean((body as { isNew?: boolean }).isNew)
      : false;
  const portfolio = parsePortfolio(
    body && typeof body === "object" && "portfolio" in body
      ? (body as { portfolio?: unknown }).portfolio
      : request.nextUrl.searchParams.get("portfolio")
  );

  const parsed = investmentProjectSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Dados do investimento inválidos.",
      },
      { status: 400 }
    );
  }

  try {
    const saved = await dbUpsertProject(parsed.data, session, portfolio);

    await dbWriteAuditLog({
      actorUserId: session.userId,
      actorUsername: session.username,
      actorDisplayName: session.displayName,
      action: isNew ? "project.created" : "project.updated",
      targetType: portfolio === "budgeted" ? "budgeted_project" : "project",
      targetId: saved.id,
      ipHash: getClientIpHash(request),
      metadata: {
        portfolio,
        title: saved.title,
        factory: saved.factory,
        priority: saved.priority,
        status: saved.status,
        estimatedValue: saved.estimatedValue,
        approvedValue: saved.approvedValue,
        excludedFromTotals: Boolean(saved.excludedFromTotals),
        isPe: Boolean(saved.isPe),
      },
    });

    return NextResponse.json({ project: saved, portfolio });
  } catch (err) {
    safeErrorLog("upsert_investment", err);
    return NextResponse.json(
      { error: "Não foi possível salvar no Supabase." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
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

  const code = request.nextUrl.searchParams.get("code")?.trim();
  const portfolio = parsePortfolio(request.nextUrl.searchParams.get("portfolio"));
  if (!code) {
    return NextResponse.json(
      { error: "Informe o código do projeto para remover." },
      { status: 400 }
    );
  }

  try {
    const removed = await dbDeleteProject(code, session, portfolio);
    if (!removed) {
      return NextResponse.json(
        { error: "Projeto não encontrado." },
        { status: 404 }
      );
    }

    await dbWriteAuditLog({
      actorUserId: session.userId,
      actorUsername: session.username,
      actorDisplayName: session.displayName,
      action: "project.deleted",
      targetType: portfolio === "budgeted" ? "budgeted_project" : "project",
      targetId: code.toUpperCase(),
      ipHash: getClientIpHash(request),
      metadata: { portfolio },
    });

    return NextResponse.json({ ok: true, portfolio });
  } catch (err) {
    safeErrorLog("delete_investment", err);
    return NextResponse.json(
      { error: "Não foi possível remover o projeto." },
      { status: 500 }
    );
  }
}
