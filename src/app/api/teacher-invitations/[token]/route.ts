import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, schools, staffProfiles, staffInvitations } from "@/lib/db/schema";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ token: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{30,100}$/.test(token)) return NextResponse.json({ error: "This invitation link is invalid." }, { status: 404 });
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const [row] = await getDb().select({
    email: staffInvitations.email, expiresAt: staffInvitations.expiresAt,
    fullName: staffProfiles.fullName, schoolName: schools.name,
  }).from(staffInvitations).innerJoin(staffProfiles, eq(staffProfiles.id, staffInvitations.staffProfileId))
    .innerJoin(schools, eq(schools.id, staffInvitations.schoolId))
    .where(and(eq(staffInvitations.tokenHash, tokenHash), isNull(staffInvitations.acceptedAt), gt(staffInvitations.expiresAt, new Date()))).limit(1);
  if (!row) return NextResponse.json({ error: "This invitation has expired or has already been used. Ask your school for a new link." }, { status: 404 });
  return NextResponse.json(row);
}

export async function POST(_request: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Create your account or sign in first." }, { status: 401 });
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{30,100}$/.test(token)) return NextResponse.json({ error: "Invalid invitation." }, { status: 404 });
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const db = getDb();
  try {
    await db.transaction(async (tx) => {
      const [invite] = await tx.select({
        id: staffInvitations.id, schoolId: staffInvitations.schoolId, staffProfileId: staffInvitations.staffProfileId,
        email: staffInvitations.email, staffUserId: staffProfiles.userId,
      }).from(staffInvitations).innerJoin(staffProfiles, eq(staffProfiles.id, staffInvitations.staffProfileId))
        .where(and(eq(staffInvitations.tokenHash, tokenHash), isNull(staffInvitations.acceptedAt), gt(staffInvitations.expiresAt, new Date()))).limit(1);
      if (!invite || invite.email.toLowerCase() !== session.user.email.toLowerCase() || (invite.staffUserId && invite.staffUserId !== session.user.id))
        throw new Error("INVITATION_INVALID");
      const [updated] = await tx.update(staffProfiles).set({ userId: session.user.id })
        .where(and(eq(staffProfiles.id, invite.staffProfileId), eq(staffProfiles.schoolId, invite.schoolId))).returning({ id: staffProfiles.id });
      if (!updated) throw new Error("STAFF_NOT_FOUND");
      await tx.insert(schoolMemberships).values({ schoolId: invite.schoolId, userId: session.user.id, role: "teacher", status: "active" }).onConflictDoNothing();
      await tx.update(staffInvitations).set({ acceptedAt: new Date() }).where(eq(staffInvitations.id, invite.id));
    });
    return NextResponse.json({ success: true, redirectTo: "/dashboard" });
  } catch (error) {
    const message = error instanceof Error && error.message === "INVITATION_INVALID"
      ? "This invitation is invalid, expired, already used, or belongs to a different email address."
      : "Could not activate this teacher account. Contact your school.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
