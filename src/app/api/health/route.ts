import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getDb().execute(sql`select 1`);

    return NextResponse.json({
      status: "ok",
      application: "online",
      database: "connected",
    });
  } catch (error) {
    // Log only non-sensitive diagnostic fields. Never log connection strings.
    const diagnostic = error as { name?: string; code?: string };
    console.error("[health] Database connectivity check failed", {
      name: diagnostic?.name ?? "UnknownError",
      code: diagnostic?.code ?? "NO_ERROR_CODE",
    });

    return NextResponse.json(
      {
        status: "degraded",
        application: "online",
        database: "unavailable",
      },
      { status: 503 },
    );
  }
}
