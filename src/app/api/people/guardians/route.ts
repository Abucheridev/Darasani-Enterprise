import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { academicYears, classes, guardians, parentInvitations, schoolGradeLevels, schoolMemberships, schools, studentGuardians, students } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

async function adminContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const [membership] = await getDb().select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role })
    .from(schoolMemberships).where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership || membership.role !== "school_admin") return { error: NextResponse.json({ error: "Only school administrators can manage guardians." }, { status: 403 }) } as const;
  return { schoolId: membership.schoolId } as const;
}

export async function GET() {
  const context = await adminContext();
  if ("error" in context) return context.error;
  const rows = await getDb().select({
    id: guardians.id, fullName: guardians.fullName, phone: guardians.phone, email: guardians.email,
    userId: guardians.userId, studentId: studentGuardians.studentId, relationship: studentGuardians.relationship,
    studentName: students.fullName, admissionNumber: students.admissionNumber,
  }).from(guardians).leftJoin(studentGuardians, eq(studentGuardians.guardianId, guardians.id))
    .leftJoin(students, eq(students.id, studentGuardians.studentId)).where(eq(guardians.schoolId, context.schoolId));
  return NextResponse.json({ guardians: rows }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const context = await adminContext();
  if ("error" in context) return context.error;
  let input: Record<string, unknown>;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const fullName = typeof input.fullName === "string" ? input.fullName.trim().slice(0, 160) : "";
  const phone = typeof input.phone === "string" ? input.phone.trim().slice(0, 32) : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase().slice(0, 320) : "";
  const studentId = typeof input.studentId === "string" ? input.studentId : "";
  const relationship = typeof input.relationship === "string" ? input.relationship.trim().slice(0, 40) : "Parent";
  if (fullName.length < 2 || !/^[+0-9()\-\s]{7,32}$/.test(phone) || !studentId || !["Parent","Mother","Father","Guardian","Other"].includes(relationship))
    return NextResponse.json({ error: "Enter a name, valid phone, learner and relationship." }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const db = getDb();
  const [student] = await db.select({ id: students.id }).from(students).where(and(eq(students.id, studentId), eq(students.schoolId, context.schoolId))).limit(1);
  if (!student) return NextResponse.json({ error: "The selected learner does not belong to this school." }, { status: 404 });
  try {
    const result = await db.transaction(async (tx) => {
      const [guardian] = await tx.insert(guardians).values({ schoolId: context.schoolId, fullName, phone, email: email || null })
        .onConflictDoUpdate({ target: [guardians.schoolId, guardians.phone], set: { fullName, email: email || null } })
        .returning({ id: guardians.id, fullName: guardians.fullName, phone: guardians.phone, email: guardians.email });
      await tx.insert(studentGuardians).values({ schoolId: context.schoolId, studentId, guardianId: guardian.id, relationship, isPrimary: false })
        .onConflictDoNothing();
      return guardian;
    });
    if (!email) return NextResponse.json({ guardian: result, invitationUrl: null }, { status: 201 });
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await db.update(parentInvitations).set({ acceptedAt: new Date() }).where(and(eq(parentInvitations.guardianId, result.id), isNull(parentInvitations.acceptedAt)));
    await db.insert(parentInvitations).values({
      schoolId: context.schoolId, guardianId: result.id, email, tokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    const base = process.env.BETTER_AUTH_URL || new URL(request.url).origin;
    return NextResponse.json({
      guardian: result,
      invitationUrl: base + "/parent-invitation/" + token,
      invitationExpiresInDays: 7,
      delivery: "copy_link",
    }, { status: 201 });
  } catch (error) {
    console.error("[guardians] Create/link failed", error instanceof Error ? error.message.slice(0, 160) : "Unknown error");
    return NextResponse.json({ error: "Could not save this guardian. Check the phone number and try again." }, { status: 409 });
  }
}
