import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { parseBackupJson } from "@/lib/investments/csv-parser";

export const dynamic = "force-dynamic";

/**
 * Rota local-only: lê o arquivo gitignored ./dados-sigilosos/investimentos-2027-inicial.json
 * quando existir no PC local. Em deploy na Vercel (sem esse arquivo), retorna { available: false }.
 */
export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const filePath = path.join(
    process.cwd(),
    "dados-sigilosos",
    "investimentos-2027-inicial.json"
  );

  try {
    const content = await fs.readFile(filePath, "utf8");
    const projects = parseBackupJson(content);
    return NextResponse.json({
      available: true,
      projects,
    });
  } catch {
    return NextResponse.json({
      available: false,
      projects: [],
    });
  }
}
