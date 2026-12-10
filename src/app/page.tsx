import React from "react";
import { requireSession } from "@/lib/auth/session";
import { dbListProjects } from "@/lib/supabase/server";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireSession();
  const [initialInvestmentProjects, initialBudgetedProjects] =
    await Promise.all([
      dbListProjects("investment"),
      dbListProjects("budgeted"),
    ]);
  return (
    <DashboardClient
      user={user}
      initialInvestmentProjects={initialInvestmentProjects}
      initialBudgetedProjects={initialBudgetedProjects}
    />
  );
}
