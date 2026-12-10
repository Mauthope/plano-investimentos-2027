import React from "react";
import { requireSession } from "@/lib/auth/session";
import { dbListProjects } from "@/lib/supabase/server";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireSession();
  const initialProjects = await dbListProjects();
  return <DashboardClient user={user} initialProjects={initialProjects} />;
}
