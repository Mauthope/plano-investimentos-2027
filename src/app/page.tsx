import React from "react";
import { requireSession } from "@/lib/auth/session";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireSession();
  return <DashboardClient user={user} />;
}
