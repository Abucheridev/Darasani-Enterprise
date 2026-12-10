import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";

export const dynamic = "force-dynamic";

function safeDiagnosticMessage(error: unknown): string {
  const message =
    error instanceof Error ? error.message : "Unknown database error";

  return message
    .replace(/postgres(?:ql)?:\/\/[^\s@]+@/gi, "postgres://[REDACTED]@")
    .replace(/(password\s*[=:]\s*)[^\s,;]+/gi, "$1[REDACTED]")
    .slice(0, 240);
}

export async function GET() {
  try {
    await getDb().execute(sql`select 1`);

    return NextResponse.json({
      status: "ok",
      application: "online",
      database: "connected",
    });
  } catch (error) {
    // Log only a redacted diagnostic message and non-sensitive error fields.
    const diagnostic = error as { name?: string; code?: string };
    console.error("[health] Database connectivity check failed", {
      name: diagnostic?.name ?? "UnknownError",
      code: diagnostic?.code ?? "NO_ERROR_CODE",
      message: safeDiagnosticMessage(error),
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
