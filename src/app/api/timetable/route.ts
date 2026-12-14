import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, asc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  academicYears, classes, classSubjects, schoolGradeLevels, schoolMemberships,
  schoolSubjects, schools, staffProfiles, studentEnrollments, students, timetableEntries,
} from "@/lib/db/schema";

export const dynamic = "force-dynamic";
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

async function getContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const db = getDb();
  const [membership] = await db.select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role })
    .from(schoolMemberships).where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  let teacherProfileId: string | null = null;
  let studentClassId: string | null = null;
  if (membership.role === "teacher") {
    const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles)
      .where(and(eq(staffProfiles.userId, session.user.id), eq(staffProfiles.schoolId, membership.schoolId),
        eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"))).limit(1);
    if (!profile) return { error: NextResponse.json({ error: "Your active teaching profile was not found." }, { status: 403 }) } as const;
    teacherProfileId = profile.id;
  } else if (membership.role === "student") {
    const [enrollment] = await db.select({ classId: studentEnrollments.classId }).from(studentEnrollments)
      .innerJoin(students, eq(studentEnrollments.studentId, students.id))
      .where(and(eq(students.userId, session.user.id), eq(students.schoolId, membership.schoolId),
        eq(students.status, "active"), eq(studentEnrollments.status, "active"))).limit(1);
    studentClassId = enrollment?.classId ?? null;
  } else if (membership.role !== "school_admin") {
    return { error: NextResponse.json({ error: "Your account cannot access timetables." }, { status: 403 }) } as const;
  }
  return { membership, teacherProfileId, studentClassId } as const;
}

export async function GET() {
  const ctx = await getContext();
  if ("error" in ctx) return ctx.error;
  const db = getDb(), schoolId = ctx.membership.schoolId;
  const rows = await db.select({
    id: timetableEntries.id, weekday: timetableEntries.weekday, startTime: timetableEntries.startTime,
    endTime: timetableEntries.endTime, room: timetableEntries.room, classId: classes.id,
    className: classes.name, stream: classes.stream, grade: schoolGradeLevels.label,
    subjectId: schoolSubjects.id, subject: schoolSubjects.name, teacherProfileId: staffProfiles.id,
    teacher: staffProfiles.fullName, academicYear: academicYears.name, academicYearId: timetableEntries.academicYearId,
  }).from(timetableEntries)
    .innerJoin(classes, eq(timetableEntries.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(schoolSubjects, eq(timetableEntries.subjectId, schoolSubjects.id))
    .innerJoin(academicYears, eq(timetableEntries.academicYearId, academicYears.id))
    .leftJoin(staffProfiles, eq(timetableEntries.teacherProfileId, staffProfiles.id))
    .where(eq(timetableEntries.schoolId, schoolId))
    .orderBy(asc(timetableEntries.weekday), asc(timetableEntries.startTime));
  let visible = rows;
  if (ctx.membership.role === "teacher") visible = rows.filter(row => row.teacherProfileId === ctx.teacherProfileId);
  if (ctx.membership.role === "student") visible = rows.filter(row => row.classId === ctx.studentClassId);
  const options = ctx.membership.role === "school_admin" ? await db.select({
    classId: classes.id, className: classes.name, stream: classes.stream, grade: schoolGradeLevels.label,
    academicYearId: classes.academicYearId, academicYear: academicYears.name,
    subjectId: schoolSubjects.id, subject: schoolSubjects.name, teacherProfileId: classSubjects.teacherProfileId,
    teacher: staffProfiles.fullName,
  }).from(classSubjects).innerJoin(classes, eq(classSubjects.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
    .innerJoin(schoolSubjects, eq(classSubjects.subjectId, schoolSubjects.id))
    .leftJoin(staffProfiles, eq(classSubjects.teacherProfileId, staffProfiles.id))
    .where(eq(classSubjects.schoolId, schoolId)).orderBy(asc(schoolGradeLevels.grade), asc(classes.name), asc(schoolSubjects.name)) : [];
  return NextResponse.json({ entries: visible, options, canManage: ctx.membership.role === "school_admin", weekdays },
    { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await getContext();
  if ("error" in ctx) return ctx.error;
  if (ctx.membership.role !== "school_admin") return NextResponse.json({ error: "Only school administrators can edit the timetable." }, { status: 403 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const action = typeof body.action === "string" ? body.action : "";
  const db = getDb(), schoolId = ctx.membership.schoolId;
  if (action === "delete") {
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return NextResponse.json({ error: "Choose a timetable entry." }, { status: 400 });
    await db.delete(timetableEntries).where(and(eq(timetableEntries.id, id), eq(timetableEntries.schoolId, schoolId)));
    return NextResponse.json({ success: true });
  }
  const classId = typeof body.classId === "string" ? body.classId : "";
  const subjectId = typeof body.subjectId === "string" ? body.subjectId : "";
  const teacherProfileId = typeof body.teacherProfileId === "string" && body.teacherProfileId ? body.teacherProfileId : null;
  const weekday = Number(body.weekday);
  const startTime = typeof body.startTime === "string" ? body.startTime : "";
  const endTime = typeof body.endTime === "string" ? body.endTime : "";
  const room = typeof body.room === "string" ? body.room.trim().slice(0, 80) : "";
  if (!classId || !subjectId || !Number.isInteger(weekday) || weekday < 1 || weekday > 5 ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) ||
    startTime >= endTime) return NextResponse.json({ error: "Complete all fields and choose a valid weekday and time range." }, { status: 400 });
  const [allocation] = await db.select({ classId: classes.id, academicYearId: classes.academicYearId })
    .from(classSubjects).innerJoin(classes, eq(classSubjects.classId, classes.id))
    .where(and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.classId, classId), eq(classSubjects.subjectId, subjectId),
      ...(teacherProfileId ? [eq(classSubjects.teacherProfileId, teacherProfileId)] : []))).limit(1);
  if (!allocation) return NextResponse.json({ error: "Choose a subject allocated to the selected class and teacher." }, { status: 400 });
  const entries = await db.select({ id: timetableEntries.id, startTime: timetableEntries.startTime, endTime: timetableEntries.endTime,
    classId: timetableEntries.classId, teacherProfileId: timetableEntries.teacherProfileId, room: timetableEntries.room })
    .from(timetableEntries).where(and(eq(timetableEntries.schoolId, schoolId), eq(timetableEntries.weekday, weekday)));
  const overlaps = entries.filter(item => startTime < item.endTime && endTime > item.startTime);
  if (overlaps.some(item => item.classId === classId))
    return NextResponse.json({ error: "This class already has a lesson during that time." }, { status: 409 });
  if (teacherProfileId && overlaps.some(item => item.teacherProfileId === teacherProfileId))
    return NextResponse.json({ error: "This teacher is already scheduled during that time." }, { status: 409 });
  if (room && overlaps.some(item => item.room?.toLowerCase() === room.toLowerCase()))
    return NextResponse.json({ error: "This room is already booked during that time." }, { status: 409 });
  const [created] = await db.insert(timetableEntries).values({ schoolId, academicYearId: allocation.academicYearId,
    classId, subjectId, teacherProfileId, weekday, startTime, endTime, room: room || null }).returning({ id: timetableEntries.id });
  return NextResponse.json({ success: true, id: created.id }, { status: 201 });
}
