import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, staffProfiles, staffInvitations } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const db = getDb();
  const [membership] = await db.select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role })
    .from(schoolMemberships).where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership || membership.role !== "school_admin") return NextResponse.json({ error: "Only school administrators can invite staff." }, { status: 403 });
  let input: { staffProfileId?: string };
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (!input.staffProfileId) return NextResponse.json({ error: "Choose a staff record." }, { status: 400 });
  const [staff] = await db.select().from(staffProfiles).where(and(
    eq(staffProfiles.id, input.staffProfileId), eq(staffProfiles.schoolId, membership.schoolId),
  )).limit(1);
  if (!staff || staff.category !== "teaching" || staff.status !== "active") return NextResponse.json({ error: "Only active teaching staff can receive teacher portal invitations." }, { status: 400 });
  if (!staff.email) return NextResponse.json({ error: "Add an email address to this staff record before creating an invitation." }, { status: 400 });
  if (staff.userId) return NextResponse.json({ error: "This staff record is already linked to a portal account." }, { status: 409 });
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await db.update(staffInvitations).set({ acceptedAt: new Date() }).where(and(
    eq(staffInvitations.staffProfileId, staff.id), isNull(staffInvitations.acceptedAt),
  ));
  await db.insert(staffInvitations).values({
    schoolId: membership.schoolId, staffProfileId: staff.id, email: staff.email.toLowerCase(),
    tokenHash, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  const base = process.env.BETTER_AUTH_URL || new URL(request.url).origin;
  return NextResponse.json({ invitationUrl: base + "/teacher-invitation/" + token, expiresInDays: 7, delivery: "copy_link" }, { status: 201 });
}
