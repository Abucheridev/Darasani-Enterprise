import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships } from "@/lib/db/schema";
import { pushPreferences, pushSubscriptions } from "@/lib/db/push-schema";

export const dynamic = "force-dynamic";
const allowedPushHosts = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"];

async function getContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const db = getDb();
  const [membership] = await db.select({ schoolId: schoolMemberships.schoolId })
    .from(schoolMemberships).where(and(
      eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"),
    )).limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  return { userId: session.user.id, schoolId: membership.schoolId } as const;
}

export async function GET() {
  const ctx = await getContext();
  if ("error" in ctx) return ctx.error;
  const db = getDb();
  const rows = await db.select({ category: pushPreferences.category, enabled: pushPreferences.enabled }).from(pushPreferences)
    .where(and(eq(pushPreferences.schoolId, ctx.schoolId), eq(pushPreferences.userId, ctx.userId)));
  return NextResponse.json({
    publicKey: process.env.VAPID_PUBLIC_KEY || null,
    configured: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
    preferences: Object.fromEntries(rows.map(row => [row.category, row.enabled])),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await getContext();
  if ("error" in ctx) return ctx.error;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const db = getDb();
  if (body.action === "subscribe") {
    const subscription = body.subscription as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined;
    const endpoint = typeof subscription?.endpoint === "string" ? subscription.endpoint : "";
    const p256dh = typeof subscription?.keys?.p256dh === "string" ? subscription.keys.p256dh : "";
    const authKey = typeof subscription?.keys?.auth === "string" ? subscription.keys.auth : "";
    let parsed: URL;
    try { parsed = new URL(endpoint); } catch {
      return NextResponse.json({ error: "The browser returned an invalid push endpoint." }, { status: 400 });
    }
    if (parsed.protocol !== "https:" || !allowedPushHosts.some(host => parsed.hostname === host || parsed.hostname.endsWith("." + host)) ||
      !p256dh || !authKey || endpoint.length > 2048) {
      return NextResponse.json({ error: "This browser push provider is not supported." }, { status: 400 });
    }
    await db.insert(pushSubscriptions).values({
      schoolId: ctx.schoolId, userId: ctx.userId, endpoint, p256dh, auth: authKey,
    }).onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { schoolId: ctx.schoolId, userId: ctx.userId, p256dh, auth: authKey, updatedAt: new Date() },
    });
    return NextResponse.json({ success: true });
  }
  if (body.action === "unsubscribe") {
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
    if (!endpoint) return NextResponse.json({ error: "Choose this device's subscription." }, { status: 400 });
    await db.delete(pushSubscriptions).where(and(
      eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, ctx.userId),
      eq(pushSubscriptions.schoolId, ctx.schoolId),
    ));
    return NextResponse.json({ success: true });
  }
  if (body.action === "preference") {
    const enabled = body.enabled;
    const categories = ["announcement", "assignment", "attendance", "result", "feedback"];
    if (typeof body.category !== "string" || !categories.includes(body.category) || typeof enabled !== "boolean")
      return NextResponse.json({ error: "Choose a valid notification preference." }, { status: 400 });
    await db.insert(pushPreferences).values({
      schoolId: ctx.schoolId, userId: ctx.userId, category: body.category, enabled,
    }).onConflictDoUpdate({
      target: [pushPreferences.schoolId, pushPreferences.userId, pushPreferences.category],
      set: { enabled, updatedAt: new Date() },
    });
    return NextResponse.json({ success: true, enabled });
  }
  return NextResponse.json({ error: "Unknown push notification action." }, { status: 400 });
}