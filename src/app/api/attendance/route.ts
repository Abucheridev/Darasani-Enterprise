import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, asc, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { sendStudentAndGuardianPush } from "@/lib/push";
import {
  academicYears, classSubjects, classes, schoolGradeLevels, schoolMemberships,
  schoolSubjects, schools, staffProfiles, studentAttendance, studentEnrollments, students,
} from "@/lib/db/schema";

export const dynamic = "force-dynamic";
const statuses = ["present", "absent", "late", "excused"] as const;

async function context() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const db = getDb();
  const [membership] = await db.select({
    schoolId: schoolMemberships.schoolId, schoolName: schools.name, role: schoolMemberships.role,
  }).from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  if (membership.role !== "school_admin" && membership.role !== "teacher")
    return { error: NextResponse.json({ error: "Your account cannot access attendance." }, { status: 403 }) } as const;
  let teacherProfileId: string | null = null;
  if (membership.role === "teacher") {
    const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles)
      .where(and(eq(staffProfiles.userId, session.user.id), eq(staffProfiles.schoolId, membership.schoolId),
        eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"))).limit(1);
    if (!profile) return { error: NextResponse.json({ error: "Your active teaching profile was not found." }, { status: 403 }) } as const;
    teacherProfileId = profile.id;
  }
  return { membership, userId: session.user.id, teacherProfileId } as const;
}
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
export async function GET(request: Request) {
  const ctx = await context(); if ("error" in ctx) return ctx.error;
  const url = new URL(request.url);
  const dateValue = url.searchParams.get("date") || new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
  if (!validDate(dateValue)) return NextResponse.json({ error: "Choose a valid date." }, { status: 400 });
  const db = getDb(), schoolId = ctx.membership.schoolId;
  const classRows = ctx.teacherProfileId
    ? await db.select({ id: classes.id, name: classes.name, stream: classes.stream, grade: schoolGradeLevels.label, year: academicYears.name, academicYearId: classes.academicYearId })
      .from(classSubjects).innerJoin(classes, eq(classSubjects.classId, classes.id))
      .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
      .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
      .where(and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.teacherProfileId, ctx.teacherProfileId)))
      .orderBy(asc(schoolGradeLevels.grade), asc(classes.name))
    : await db.select({ id: classes.id, name: classes.name, stream: classes.stream, grade: schoolGradeLevels.label, year: academicYears.name, academicYearId: classes.academicYearId })
      .from(classes).innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
      .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
      .where(eq(classes.schoolId, schoolId)).orderBy(asc(schoolGradeLevels.grade), asc(classes.name));
  const uniqueClasses = [...new Map(classRows.map(row => [row.id, row])).values()];
  const requested = url.searchParams.get("classId") || "";
  const chosen = uniqueClasses.find(x => x.id === requested) || uniqueClasses[0];
  if (!chosen) return NextResponse.json({ school: { name: ctx.membership.schoolName }, classes: [], students: [], date: dateValue });
  const enrolled = await db.select({ studentId: students.id, enrollmentId: studentEnrollments.id, admissionNumber: students.admissionNumber, fullName: students.fullName })
    .from(studentEnrollments).innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .where(and(eq(studentEnrollments.schoolId, schoolId), eq(studentEnrollments.classId, chosen.id),
      eq(studentEnrollments.academicYearId, chosen.academicYearId), eq(studentEnrollments.status, "active"),
      eq(students.status, "active"))).orderBy(asc(students.fullName));
  const attendance = enrolled.length ? await db.select({
    studentId: studentAttendance.studentId, status: studentAttendance.status, note: studentAttendance.note,
  }).from(studentAttendance).where(and(eq(studentAttendance.schoolId, schoolId),
    eq(studentAttendance.classId, chosen.id), eq(studentAttendance.attendanceDate, dateValue))) : [];
  const byId = new Map(attendance.map(x => [x.studentId, x]));
  return NextResponse.json({
    school: { name: ctx.membership.schoolName }, classes: uniqueClasses, selectedClassId: chosen.id, date: dateValue,
    students: enrolled.map(x => ({ ...x, status: byId.get(x.studentId)?.status ?? null, note: byId.get(x.studentId)?.note ?? "" })),
  }, { headers: { "Cache-Control": "no-store" } });
}
export async function POST(request: Request) {
  const ctx = await context(); if ("error" in ctx) return ctx.error;
  let body: { date?: unknown; classId?: unknown; records?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const dateValue = typeof body.date === "string" ? body.date : "";
  const classId = typeof body.classId === "string" ? body.classId : "";
  if (!validDate(dateValue) || !classId || !Array.isArray(body.records) || body.records.length > 500)
    return NextResponse.json({ error: "Choose a valid class and date." }, { status: 400 });
  const records = body.records as Array<{ studentId?: unknown; status?: unknown; note?: unknown }>;
  if (records.some(x => typeof x.studentId !== "string" || !statuses.includes(x.status as typeof statuses[number])))
    return NextResponse.json({ error: "Mark every learner with a valid attendance status." }, { status: 400 });
  const ids = records.map(x => x.studentId as string);
  if (new Set(ids).size !== ids.length) return NextResponse.json({ error: "Duplicate learner in register." }, { status: 400 });
  const db = getDb(), schoolId = ctx.membership.schoolId;
  const [schoolClass] = await db.select({ id: classes.id, academicYearId: classes.academicYearId }).from(classes)
    .where(and(eq(classes.id, classId), eq(classes.schoolId, schoolId))).limit(1);
  if (!schoolClass) return NextResponse.json({ error: "Class not found in this school." }, { status: 404 });
  if (ctx.teacherProfileId) {
    const [allocation] = await db.select({ id: classSubjects.id }).from(classSubjects)
      .where(and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.classId, classId),
        eq(classSubjects.teacherProfileId, ctx.teacherProfileId))).limit(1);
    if (!allocation) return NextResponse.json({ error: "You can only record attendance for classes assigned to you." }, { status: 403 });
  }
  const enrollments = ids.length ? await db.select({
    studentId: studentEnrollments.studentId, enrollmentId: studentEnrollments.id,
  }).from(studentEnrollments).innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .where(and(eq(studentEnrollments.schoolId, schoolId), eq(studentEnrollments.classId, classId),
      eq(studentEnrollments.academicYearId, schoolClass.academicYearId), eq(studentEnrollments.status, "active"),
      eq(students.status, "active"), inArray(studentEnrollments.studentId, ids))) : [];
  if (enrollments.length !== ids.length)
    return NextResponse.json({ error: "One or more learners are not actively enrolled in this class." }, { status: 400 });
  try {
    await db.transaction(async tx => {
      for (const item of records) {
        const enrollment = enrollments.find(x => x.studentId === item.studentId);
        if (!enrollment) throw new Error("Enrollment missing");
        await tx.insert(studentAttendance).values({
          schoolId, studentId: item.studentId as string, enrollmentId: enrollment.enrollmentId,
          classId, attendanceDate: dateValue, status: item.status as typeof statuses[number],
          note: typeof item.note === "string" ? item.note.trim().slice(0, 500) || null : null,
          markedBy: ctx.userId,
        }).onConflictDoUpdate({ target: [studentAttendance.studentId, studentAttendance.attendanceDate], set: {
          enrollmentId: enrollment.enrollmentId, classId, status: item.status as typeof statuses[number],
          note: typeof item.note === "string" ? item.note.trim().slice(0, 500) || null : null,
          markedBy: ctx.userId, updatedAt: new Date(),
        } });
      }
    });
    await sendStudentAndGuardianPush(schoolId, ids, "attendance", { title: "Attendance updated", body: "Attendance has been updated for " + dateValue + ".", url: "/", tag: "darasani-attendance-" + classId + "-" + dateValue });
    return NextResponse.json({ success: true, saved: records.length });
  } catch (error) {
    console.error("[attendance] Save failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
    return NextResponse.json({ error: "Attendance could not be saved. Reload the register and try again." }, { status: 500 });
  }
}
