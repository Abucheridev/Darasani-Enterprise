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
  } catch {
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
