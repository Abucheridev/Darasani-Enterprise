import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, desc, eq, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  academicYears, classes, guardians, schoolGradeLevels,
  schoolMemberships, schools, staffProfiles, studentEnrollments, studentGuardians,
  students, schoolInvitations,
} from "@/lib/db/schema";

export const dynamic = "force-dynamic";

async function getAdminContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const [membership] = await getDb().select({
    schoolId: schoolMemberships.schoolId,
    schoolName: schools.name,
    role: schoolMemberships.role,
  }).from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  if (membership.role !== "school_admin") return { error: NextResponse.json({ error: "Only school administrators can manage school records." }, { status: 403 }) } as const;
  return { membership } as const;
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function optionalText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const result = value.trim();
  return result ? result.slice(0, max) : null;
}

export async function GET() {
  const context = await getAdminContext();
  if ("error" in context) return context.error;
  const schoolId = context.membership.schoolId;
  const db = getDb();
  const [studentRows, staffRows, grades, years, classRows] = await Promise.all([
    db.select({
      id: students.id,
      email: students.email,
      username: students.username,
      admissionNumber: students.admissionNumber,
      fullName: students.fullName,
      dateOfBirth: students.dateOfBirth,
      status: students.status,
      gradeLevelId: studentEnrollments.gradeLevelId,
      grade: schoolGradeLevels.label,
      academicYearId: studentEnrollments.academicYearId,
      academicYear: academicYears.name,
      classId: classes.id,
      className: classes.name,
      stream: classes.stream,
    }).from(students)
      .leftJoin(studentEnrollments, and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.status, "active")))
      .leftJoin(schoolGradeLevels, eq(studentEnrollments.gradeLevelId, schoolGradeLevels.id))
      .leftJoin(classes, eq(studentEnrollments.classId, classes.id))
      .leftJoin(academicYears, eq(studentEnrollments.academicYearId, academicYears.id))
      .where(eq(students.schoolId, schoolId)).orderBy(students.fullName),
    db.select().from(staffProfiles).where(eq(staffProfiles.schoolId, schoolId)).orderBy(staffProfiles.fullName),
    db.select().from(schoolGradeLevels).where(and(eq(schoolGradeLevels.schoolId, schoolId), eq(schoolGradeLevels.enabled, true))).orderBy(schoolGradeLevels.grade),
    db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)).orderBy(desc(academicYears.startDate)),
    db.select({
      id: classes.id,
      name: classes.name,
      stream: classes.stream,
      gradeLevelId: classes.gradeLevelId,
      academicYearId: classes.academicYearId,
    }).from(classes).where(eq(classes.schoolId, schoolId)),
  ]);
  const studentIds = studentRows.map((student) => student.id);
  const guardianRows = studentIds.length ? await db.select({
    studentId: studentGuardians.studentId,
    fullName: guardians.fullName,
    phone: guardians.phone,
    relationship: studentGuardians.relationship,
    isPrimary: studentGuardians.isPrimary,
  }).from(studentGuardians).innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
    .where(eq(studentGuardians.schoolId, schoolId)) : [];
  const studentsWithGuardians = studentRows.map((student) => ({
    ...student,
    guardians: guardianRows.filter((guardian) => guardian.studentId === student.id),
  }));
  return NextResponse.json({
    school: { name: context.membership.schoolName },
    students: studentsWithGuardians,
    staff: staffRows,
    grades,
    years,
    classes: classRows,
  }, { headers: { "Cache-Control": "no-store" } });
}


export async function DELETE(request: Request) {
  const context = await getAdminContext();
  if ("error" in context) return context.error;
  let input: { personType?: string; personId?: string };
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const { personType, personId } = input;
  if (!personId || !["student", "staff", "guardian"].includes(personType || "")) return NextResponse.json({ error: "Choose a valid person." }, { status: 400 });
  const db = getDb(), schoolId = context.membership.schoolId;
  try {
    if (personType === "student") {
      const [person] = await db.select({ id: students.id, userId: students.userId }).from(students).where(and(eq(students.id, personId), eq(students.schoolId, schoolId))).limit(1);
      if (!person) return NextResponse.json({ error: "Learner not found." }, { status: 404 });
      await db.transaction(async tx => {
        await tx.update(students).set({ status: "withdrawn", userId: null }).where(eq(students.id, personId));
        await tx.update(studentEnrollments).set({ status: "withdrawn" }).where(and(eq(studentEnrollments.studentId, personId), eq(studentEnrollments.schoolId, schoolId), eq(studentEnrollments.status, "active")));
        if (person.userId) await tx.update(schoolMemberships).set({ status: "suspended" }).where(and(eq(schoolMemberships.userId, person.userId), eq(schoolMemberships.schoolId, schoolId), eq(schoolMemberships.role, "student")));
        await tx.update(schoolInvitations).set({ revokedAt: new Date() }).where(and(eq(schoolInvitations.personId, personId), eq(schoolInvitations.schoolId, schoolId), isNull(schoolInvitations.acceptedAt)));
      });
    } else if (personType === "staff") {
      const [person] = await db.select({ id: staffProfiles.id, userId: staffProfiles.userId }).from(staffProfiles).where(and(eq(staffProfiles.id, personId), eq(staffProfiles.schoolId, schoolId))).limit(1);
      if (!person) return NextResponse.json({ error: "Staff record not found." }, { status: 404 });
      await db.transaction(async tx => {
        await tx.update(staffProfiles).set({ status: "inactive", userId: null }).where(eq(staffProfiles.id, personId));
        if (person.userId) await tx.update(schoolMemberships).set({ status: "suspended" }).where(and(eq(schoolMemberships.userId, person.userId), eq(schoolMemberships.schoolId, schoolId), eq(schoolMemberships.role, "teacher")));
        await tx.update(schoolInvitations).set({ revokedAt: new Date() }).where(and(eq(schoolInvitations.personId, personId), eq(schoolInvitations.schoolId, schoolId), isNull(schoolInvitations.acceptedAt)));
      });
    } else {
      const [person] = await db.select({ id: guardians.id, userId: guardians.userId }).from(guardians).where(and(eq(guardians.id, personId), eq(guardians.schoolId, schoolId))).limit(1);
      if (!person) return NextResponse.json({ error: "Guardian not found." }, { status: 404 });
      await db.transaction(async tx => {
        await tx.update(schoolInvitations).set({ revokedAt: new Date() }).where(and(eq(schoolInvitations.personId, personId), eq(schoolInvitations.schoolId, schoolId), isNull(schoolInvitations.acceptedAt)));
        if (person.userId) await tx.update(schoolMemberships).set({ status: "suspended" }).where(and(eq(schoolMemberships.userId, person.userId), eq(schoolMemberships.schoolId, schoolId), eq(schoolMemberships.role, "parent")));
        await tx.delete(guardians).where(and(eq(guardians.id, personId), eq(guardians.schoolId, schoolId)));
      });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[people] Removal failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
    return NextResponse.json({ error: "Could not remove this person. Check whether related records still require them." }, { status: 409 });
  }
}

export async function POST(request: Request) {
  const context = await getAdminContext();
  if ("error" in context) return context.error;
  let input: Record<string, unknown>;
  try { input = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const db = getDb();
  const schoolId = context.membership.schoolId;

  if (input.action === "create_student") {
    const fullName = optionalText(input.fullName, 160) ?? "";
    const admissionNumber = optionalText(input.admissionNumber, 80) ?? "";
    const username = optionalText(input.username, 32)?.toLowerCase() ?? "";
    const dateOfBirth = input.dateOfBirth === "" || input.dateOfBirth == null ? null : input.dateOfBirth;
    const email = optionalText(input.email, 320)?.toLowerCase() ?? null;
    if (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid learner email address." }, { status: 400 });
    const academicYearId = optionalText(input.academicYearId, 64) ?? "";
    const gradeLevelId = optionalText(input.gradeLevelId, 64) ?? "";
    const classId = optionalText(input.classId, 64) ?? "";
    const guardianName = optionalText(input.guardianName, 160);
    const guardianPhone = optionalText(input.guardianPhone, 32);
    const guardianEmail = optionalText(input.guardianEmail, 320);
    const relationship = optionalText(input.relationship, 40) ?? "Parent";
    if (fullName.length < 2 || admissionNumber.length < 1 || !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username) || !academicYearId || !gradeLevelId || !classId)
      return NextResponse.json({ error: "Enter a username (3–32 letters, numbers, dots, underscores or hyphens) and complete the learner's name, admission number, academic year, grade and class." }, { status: 400 });
    if (dateOfBirth !== null && !isDate(dateOfBirth))
      return NextResponse.json({ error: "Enter a valid date of birth." }, { status: 400 });
    if (Boolean(guardianName) !== Boolean(guardianPhone))
      return NextResponse.json({ error: "Enter both the guardian's name and phone number, or leave both blank." }, { status: 400 });
    if (guardianPhone && !/^[+0-9()\-\s]{7,32}$/.test(guardianPhone))
      return NextResponse.json({ error: "Enter a valid guardian phone number." }, { status: 400 });
    if (guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail))
      return NextResponse.json({ error: "Enter a valid guardian email address." }, { status: 400 });

    const [year] = await db.select({ id: academicYears.id }).from(academicYears)
      .where(and(eq(academicYears.id, academicYearId), eq(academicYears.schoolId, schoolId))).limit(1);
    const [grade] = await db.select({ id: schoolGradeLevels.id }).from(schoolGradeLevels)
      .where(and(eq(schoolGradeLevels.id, gradeLevelId), eq(schoolGradeLevels.schoolId, schoolId), eq(schoolGradeLevels.enabled, true))).limit(1);
    const [schoolClass] = await db.select({ id: classes.id }).from(classes)
      .where(and(eq(classes.id, classId), eq(classes.schoolId, schoolId), eq(classes.academicYearId, academicYearId), eq(classes.gradeLevelId, gradeLevelId))).limit(1);
    if (!year || !grade || !schoolClass)
      return NextResponse.json({ error: "The selected academic year, grade and class do not match this school." }, { status: 400 });

    try {
      const created = await db.transaction(async (tx) => {
        const [student] = await tx.insert(students).values({
          schoolId, admissionNumber, username, fullName, dateOfBirth, email,
        }).returning({ id: students.id, admissionNumber: students.admissionNumber, username: students.username, fullName: students.fullName, dateOfBirth: students.dateOfBirth, status: students.status });
        await tx.insert(studentEnrollments).values({
          schoolId, studentId: student.id, academicYearId, gradeLevelId, classId,
        });
        if (guardianName && guardianPhone) {
          const [guardian] = await tx.insert(guardians).values({
            schoolId, fullName: guardianName, phone: guardianPhone, email: guardianEmail,
          }).onConflictDoUpdate({
            target: [guardians.schoolId, guardians.phone],
            set: { fullName: guardianName, email: guardianEmail },
          }).returning({ id: guardians.id });
          await tx.insert(studentGuardians).values({
            schoolId, studentId: student.id, guardianId: guardian.id, relationship, isPrimary: true,
          });
        }
        return student;
      });
      return NextResponse.json({ success: true, student: created }, { status: 201 });
    } catch (error) {
      console.error("[people] Student creation failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
      return NextResponse.json({ error: "Could not create the learner. Check that the admission number is not already in use." }, { status: 409 });
    }
  }

  if (input.action === "create_staff") {
    const staffNumber = optionalText(input.staffNumber, 80) ?? "";
    const fullName = optionalText(input.fullName, 160) ?? "";
    const category = input.category === "teaching" || input.category === "non_teaching" ? input.category : null;
    const email = optionalText(input.email, 320);
    const phone = optionalText(input.phone, 32);
    const jobTitle = optionalText(input.jobTitle, 120);
    const department = optionalText(input.department, 120);
    if (staffNumber.length < 1 || fullName.length < 2 || !category)
      return NextResponse.json({ error: "Enter a staff number, full name and staff category." }, { status: 400 });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return NextResponse.json({ error: "Enter a valid staff email address." }, { status: 400 });
    if (phone && !/^[+0-9()\-\s]{7,32}$/.test(phone))
      return NextResponse.json({ error: "Enter a valid staff phone number." }, { status: 400 });
    try {
      const [staff] = await db.insert(staffProfiles).values({
        schoolId, staffNumber, fullName, category, email, phone, jobTitle, department,
      }).returning();
      return NextResponse.json({ success: true, staff }, { status: 201 });
    } catch (error) {
      console.error("[people] Staff creation failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
      return NextResponse.json({ error: "Could not add this staff member. Check that the staff number is not already in use." }, { status: 409 });
    }
  }

  return NextResponse.json({ error: "Unknown people management action." }, { status: 400 });
}
