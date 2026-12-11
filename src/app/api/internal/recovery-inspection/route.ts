import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const expected = process.env.DARASANI_RECOVERY_KEY;
  const supplied = new URL(request.url).searchParams.get("key") ?? "";
  if (!expected || supplied.length !== expected.length ||
      !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  try {
    const result = await getDb().execute(sql`
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.created_at,
        EXISTS (
          SELECT 1 FROM auth_accounts a WHERE a.user_id = u.id
        ) AS has_auth_account,
        EXISTS (
          SELECT 1 FROM school_memberships m WHERE m.user_id = u.id
        ) AS has_membership
      FROM users u
      WHERE NOT EXISTS (
        SELECT 1 FROM auth_accounts a WHERE a.user_id = u.id
      )
      AND NOT EXISTS (
        SELECT 1 FROM school_memberships m WHERE m.user_id = u.id
      )
      ORDER BY u.created_at DESC
      LIMIT 10
    `);
    return NextResponse.json(
      { inspected: true, orphanCandidates: result },
      { headers: { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" } },
    );
  } catch (error) {
    console.error("[temporary-recovery] Inspection failed", {
      message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error",
    });
    return NextResponse.json({ error: "Inspection failed." }, { status: 500 });
  }
}
