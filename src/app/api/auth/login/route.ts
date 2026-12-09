import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import { safeCompareStrings } from "@/lib/auth/password";
import {
  buildSessionCookieConfig,
  createSessionToken,
} from "@/lib/auth/token";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Informe o usuário"),
  password: z.string().min(1, "Informe a senha"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Usuário e senha são obrigatórios." },
        { status: 400 }
      );
    }

    const env = getServerEnv();
    const inputUser = parsed.data.username.toLowerCase();
    const expectedUser = env.AUTH_USERNAME.toLowerCase();

    const validUser = safeCompareStrings(inputUser, expectedUser);
    const validPass = safeCompareStrings(parsed.data.password, env.AUTH_PASSWORD);

    if (!validUser || !validPass) {
      return NextResponse.json(
        { error: "Usuário ou senha inválidos." },
        { status: 401 }
      );
    }

    const token = createSessionToken(
      {
        userId: "local-diretoria",
        username: env.AUTH_USERNAME,
        displayName: "Diretoria Executiva",
        role: "diretoria",
      },
      env.SESSION_SECRET
    );

    const response = NextResponse.json({ ok: true, redirectTo: "/" });
    response.cookies.set(buildSessionCookieConfig(token));
    return response;
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes("SESSION_SECRET")
        ? "Variável SESSION_SECRET não configurada no ambiente."
        : "Não foi possível validar o acesso.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
