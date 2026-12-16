import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schools, schoolMemberships, students, learnerHealthProfiles, learnerHealthIncidents, learnerWelfareCases, learnerSensitiveAccessLog } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

async function getAdminContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const [membership] = await getDb().select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role })
    .from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership || membership.role !== "school_admin") return { error: NextResponse.json({ error: "Confidential records are restricted to authorised school administrators." }, { status: 403 }) } as const;
  return { userId: session.user.id, schoolId: membership.schoolId } as const;
}
function clean(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const result = value.trim();
  return result ? result.slice(0, max) : null;
}

export async function GET() {
  const context = await getAdminContext();
  if ("error" in context) return context.error;
  const db = getDb();
  const [profiles, incidents, welfareCases, learners] = await Promise.all([
    db.select().from(learnerHealthProfiles).where(eq(learnerHealthProfiles.schoolId, context.schoolId)).orderBy(desc(learnerHealthProfiles.updatedAt)),
    db.select().from(learnerHealthIncidents).where(eq(learnerHealthIncidents.schoolId, context.schoolId)).orderBy(desc(learnerHealthIncidents.occurredAt)).limit(100),
    db.select().from(learnerWelfareCases).where(eq(learnerWelfareCases.schoolId, context.schoolId)).orderBy(desc(learnerWelfareCases.updatedAt)).limit(100),
    db.select({ id: students.id, fullName: students.fullName, admissionNumber: students.admissionNumber }).from(students)
      .where(and(eq(students.schoolId, context.schoolId), eq(students.status, "active"))).orderBy(students.fullName),
  ]);
  const access = [
    ...profiles.map((r) => ({ studentId: r.studentId, recordType: "health_profile" as const, recordId: r.id })),
    ...incidents.map((r) => ({ studentId: r.studentId, recordType: "health_incident" as const, recordId: r.id })),
    ...welfareCases.map((r) => ({ studentId: r.studentId, recordType: "welfare_case" as const, recordId: r.id })),
  ];
  if (access.length) await db.insert(learnerSensitiveAccessLog).values(access.map((r) => ({
    schoolId: context.schoolId, actorUserId: context.userId, ...r, action: "view" as const, reason: "Viewed in Learner Health & Welfare workspace",
  })));
  return NextResponse.json({ learners, profiles, incidents, welfareCases }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const context = await getAdminContext();
  if ("error" in context) return context.error;
  let input: Record<string, unknown>;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const studentId = clean(input.studentId, 64);
  if (!studentId) return NextResponse.json({ error: "Select a learner." }, { status: 400 });
  const db = getDb();
  const [learner] = await db.select({ id: students.id }).from(students)
    .where(and(eq(students.id, studentId), eq(students.schoolId, context.schoolId))).limit(1);
  if (!learner) return NextResponse.json({ error: "Learner not found in this school." }, { status: 404 });

  try {
    if (input.action === "save_health_profile") {
      const values = {
        allergies: clean(input.allergies, 4000), medicalConditions: clean(input.medicalConditions, 4000),
        prescribedMedication: clean(input.prescribedMedication, 4000), emergencyInstructions: clean(input.emergencyInstructions, 4000),
        accessibilitySupport: clean(input.accessibilitySupport, 4000), emergencyContactName: clean(input.emergencyContactName, 160),
        emergencyContactPhone: clean(input.emergencyContactPhone, 32),
      };
      if (values.emergencyContactPhone && !/^[+0-9()\-\\s]{7,32}$/.test(values.emergencyContactPhone)) return NextResponse.json({ error: "Enter a valid emergency contact phone number." }, { status: 400 });
      const [record] = await db.insert(learnerHealthProfiles).values({ schoolId: context.schoolId, studentId, createdBy: context.userId, ...values, updatedAt: new Date() })
        .onConflictDoUpdate({ target: [learnerHealthProfiles.schoolId, learnerHealthProfiles.studentId], set: { ...values, updatedAt: new Date() } })
        .returning({ id: learnerHealthProfiles.id });
      await db.insert(learnerSensitiveAccessLog).values({ schoolId: context.schoolId, actorUserId: context.userId, studentId, recordType: "health_profile", recordId: record.id, action: "update", reason: "Saved learner health profile" });
      return NextResponse.json({ success: true, id: record.id });
    }
    if (input.action === "record_incident") {
      const incidentType = ["injury", "illness", "emergency", "other"].includes(String(input.incidentType)) ? String(input.incidentType) : null;
      const occurredAt = typeof input.occurredAt === "string" ? new Date(input.occurredAt) : new Date("");
      const description = clean(input.description, 8000), actionTaken = clean(input.actionTaken, 8000);
      if (!incidentType || Number.isNaN(occurredAt.getTime()) || !description || !actionTaken) return NextResponse.json({ error: "Enter incident type, date and time, description, and action taken." }, { status: 400 });
      const [record] = await db.insert(learnerHealthIncidents).values({
        schoolId: context.schoolId, studentId, incidentType, occurredAt, location: clean(input.location, 160),
        description, actionTaken, parentNotified: input.parentNotified === true, referredForCare: input.referredForCare === true, recordedBy: context.userId,
      }).returning({ id: learnerHealthIncidents.id });
      await db.insert(learnerSensitiveAccessLog).values({ schoolId: context.schoolId, actorUserId: context.userId, studentId, recordType: "health_incident", recordId: record.id, action: "create", reason: "Recorded learner health incident" });
      return NextResponse.json({ success: true, id: record.id }, { status: 201 });
    }
    if (input.action === "create_welfare_case") {
      const caseType = ["counselling", "safeguarding", "wellbeing", "attendance_support", "other"].includes(String(input.caseType)) ? String(input.caseType) : null;
      const concernSummary = clean(input.concernSummary, 500), followUpDue = clean(input.followUpDue, 10);
      if (!caseType || !concernSummary) return NextResponse.json({ error: "Enter a case type and brief concern summary." }, { status: 400 });
      if (followUpDue && !/^\d{4}-\d{2}-\d{2}$/.test(followUpDue)) return NextResponse.json({ error: "Enter a valid follow-up date." }, { status: 400 });
      const [record] = await db.insert(learnerWelfareCases).values({
        schoolId: context.schoolId, studentId, caseType, concernSummary, confidentialNotes: clean(input.confidentialNotes, 12000),
        followUpDue, assignedTo: context.userId, createdBy: context.userId,
      }).returning({ id: learnerWelfareCases.id });
      await db.insert(learnerSensitiveAccessLog).values({ schoolId: context.schoolId, actorUserId: context.userId, studentId, recordType: "welfare_case", recordId: record.id, action: "create", reason: "Created confidential welfare case" });
      return NextResponse.json({ success: true, id: record.id }, { status: 201 });
    }
    return NextResponse.json({ error: "Unknown health and welfare action." }, { status: 400 });
  } catch (error) {
    console.error("[health-welfare] Save failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
    return NextResponse.json({ error: "Could not save this record. Confirm migration 0020 has been applied." }, { status: 500 });
  }
}
