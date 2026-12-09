import { NextResponse } from "next/server";
import { buildClearSessionCookieConfig } from "@/lib/auth/token";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(buildClearSessionCookieConfig());
  return response;
}
