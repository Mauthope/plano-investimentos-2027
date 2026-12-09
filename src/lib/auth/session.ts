import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { SessionUser } from "@/types/auth";
import { getServerEnv } from "@/lib/env";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth/token";

export async function getCurrentSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { SESSION_SECRET } = getServerEnv();
    const verified = verifySessionToken(token, SESSION_SECRET);
    if (!verified) return null;
    return {
      userId: verified.userId,
      username: verified.username,
      displayName: verified.displayName,
      role: verified.role,
    };
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<SessionUser> {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  return session;
}
