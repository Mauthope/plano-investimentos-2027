import { NextResponse } from "next/server";
import { dbListProjects } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const projects = await dbListProjects();
    return NextResponse.json(
      { ok: true, database: "supabase", projectCount: projects.length },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, database: "supabase" },
      {
        status: 500,
        headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
      }
    );
  }
}
