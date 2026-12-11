import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { guardians, parentInvitations, schoolMemberships, schools } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ token: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{30,100}$/.test(token)) return NextResponse.json({ error: "This invitation link is invalid." }, { status: 404 });
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const [row] = await getDb().select({
    id: parentInvitations.id, email: parentInvitations.email, expiresAt: parentInvitations.expiresAt,
    guardianName: guardians.fullName, schoolName: schools.name,
  }).from(parentInvitations).innerJoin(guardians, eq(guardians.id, parentInvitations.guardianId))
    .innerJoin(schools, eq(schools.id, parentInvitations.schoolId))
    .where(and(eq(parentInvitations.tokenHash, tokenHash), isNull(parentInvitations.acceptedAt), gt(parentInvitations.expiresAt, new Date()))).limit(1);
  if (!row) return NextResponse.json({ error: "This invitation has expired or has already been used. Ask your school for a new link." }, { status: 404 });
  return NextResponse.json({ email: row.email, guardianName: row.guardianName, schoolName: row.schoolName, expiresAt: row.expiresAt });
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Create your account or sign in first." }, { status: 401 });
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{30,100}$/.test(token)) return NextResponse.json({ error: "Invalid invitation." }, { status: 404 });
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const db = getDb();
  try {
    await db.transaction(async (tx) => {
      const [invite] = await tx.select({
        id: parentInvitations.id, schoolId: parentInvitations.schoolId, guardianId: parentInvitations.guardianId, email: parentInvitations.email, guardianUserId: guardians.userId,
      }).from(parentInvitations).innerJoin(guardians, eq(guardians.id, parentInvitations.guardianId)).where(and(
        eq(parentInvitations.tokenHash, tokenHash), isNull(parentInvitations.acceptedAt), gt(parentInvitations.expiresAt, new Date()),
      )).limit(1);
      if (!invite || invite.email.toLowerCase() !== session.user.email.toLowerCase() || (invite.guardianUserId && invite.guardianUserId !== session.user.id)) throw new Error("INVITATION_INVALID");
      const [guardian] = await tx.update(guardians).set({ userId: session.user.id }).where(and(
        eq(guardians.id, invite.guardianId), eq(guardians.schoolId, invite.schoolId),
      )).returning({ id: guardians.id });
      if (!guardian) throw new Error("GUARDIAN_NOT_FOUND");
      await tx.insert(schoolMemberships).values({ schoolId: invite.schoolId, userId: session.user.id, role: "parent", status: "active" }).onConflictDoNothing();
      await tx.update(parentInvitations).set({ acceptedAt: new Date() }).where(eq(parentInvitations.id, invite.id));
    });
    return NextResponse.json({ success: true, redirectTo: "/parent" });
  } catch (error) {
    const message = error instanceof Error && error.message === "INVITATION_INVALID"
      ? "This invitation is invalid, expired, already used, or belongs to a different email address."
      : "Could not activate this parent account. Contact your school.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
