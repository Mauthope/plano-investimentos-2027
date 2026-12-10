import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import {
  dbCreateUser,
  dbListUsers,
  dbUpdateUser,
  dbWriteAuditLog,
} from "@/lib/supabase/server";
import {
  assertSameOrigin,
  getClientIpHash,
  safeErrorLog,
} from "@/lib/security/http";
import { validateStrongPassword } from "@/lib/security/validation";

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, "Usuário deve ter ao menos 2 caracteres")
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, "Use apenas letras, números, ponto, _ ou -"),
  displayName: z.string().trim().min(2, "Informe o nome de exibição").max(80),
  role: z.enum(["director", "editor", "viewer"]),
  password: z.string().min(6, "A senha deve ter ao menos 6 caracteres"),
});

const updateUserSchema = z.object({
  userId: z.string().uuid("ID de usuário inválido"),
  displayName: z.string().trim().min(2).max(80).optional(),
  role: z.enum(["director", "editor", "viewer"]).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "director") {
    return NextResponse.json({ error: "Acesso restrito à Diretoria." }, { status: 403 });
  }

  try {
    const users = await dbListUsers();
    return NextResponse.json({ users });
  } catch (err) {
    safeErrorLog("list_users", err);
    return NextResponse.json(
      { error: "Falha ao listar usuários." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origem não autorizada." }, { status: 403 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "director") {
    return NextResponse.json({ error: "Acesso restrito à Diretoria." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Dados inválidos." },
      { status: 400 }
    );
  }

  const strengthError = validateStrongPassword(parsed.data.password);
  if (strengthError) {
    return NextResponse.json({ error: strengthError }, { status: 400 });
  }

  try {
    const created = await dbCreateUser({
      username: parsed.data.username.toLowerCase(),
      displayName: parsed.data.displayName,
      role: parsed.data.role,
      passwordHash: hashPassword(parsed.data.password),
    });

    await dbWriteAuditLog({
      actorUserId: session.userId,
      actorUsername: session.username,
      actorDisplayName: session.displayName,
      action: "user.created",
      targetType: "user",
      targetId: created.username,
      ipHash: getClientIpHash(request),
      metadata: { role: created.role, displayName: created.displayName },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    safeErrorLog("create_user", err);
    const msg =
      err instanceof Error && err.message.toLowerCase().includes("duplicate")
        ? "Já existe um usuário com este nome."
        : "Não foi possível criar o usuário.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origem não autorizada." }, { status: 403 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "director") {
    return NextResponse.json({ error: "Acesso restrito à Diretoria." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Dados inválidos." },
      { status: 400 }
    );
  }

  if (parsed.data.userId === session.userId && parsed.data.isActive === false) {
    return NextResponse.json(
      { error: "Você não pode desativar o próprio usuário logado." },
      { status: 400 }
    );
  }

  try {
    const updated = await dbUpdateUser({
      userId: parsed.data.userId,
      displayName: parsed.data.displayName,
      role: parsed.data.role,
      isActive: parsed.data.isActive,
      passwordHash: parsed.data.password
        ? hashPassword(parsed.data.password)
        : undefined,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Usuário não encontrado." },
        { status: 404 }
      );
    }

    await dbWriteAuditLog({
      actorUserId: session.userId,
      actorUsername: session.username,
      actorDisplayName: session.displayName,
      action: "user.updated",
      targetType: "user",
      targetId: updated.username,
      ipHash: getClientIpHash(request),
      metadata: {
        role: updated.role,
        isActive: updated.isActive,
        passwordReset: Boolean(parsed.data.password),
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    safeErrorLog("update_user", err);
    return NextResponse.json(
      { error: "Não foi possível atualizar o usuário." },
      { status: 500 }
    );
  }
}
