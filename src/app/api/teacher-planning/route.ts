import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, asc, desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  academicYears, classes, classSubjects, schoolGradeLevels, schoolMemberships,
  schoolSubjects, schools, staffProfiles, terms, teacherLessonPlans,
  teacherSchemeWeeks, teacherSchemesOfWork,
} from "@/lib/db/schema";

export const dynamic = "force-dynamic";

async function getContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const db = getDb();
  const [membership] = await db.select({
    schoolId: schoolMemberships.schoolId,
    schoolName: schools.name,
    role: schoolMemberships.role,
  }).from(schoolMemberships)
    .innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active")))
    .limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  if (membership.role !== "school_admin" && membership.role !== "teacher")
    return { error: NextResponse.json({ error: "Your account cannot access teacher planning." }, { status: 403 }) } as const;
  let teacherProfileId: string | null = null;
  if (membership.role === "teacher") {
    const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles)
      .where(and(eq(staffProfiles.userId, session.user.id), eq(staffProfiles.schoolId, membership.schoolId),
        eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"))).limit(1);
    if (!profile) return { error: NextResponse.json({ error: "Your active teaching profile was not found." }, { status: 403 }) } as const;
    teacherProfileId = profile.id;
  }
  return { userId: session.user.id, membership, teacherProfileId } as const;
}

function str(value: unknown, max = 4000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const dateValue = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(dateValue.getTime()) && dateValue.toISOString().slice(0, 10) === value;
}

export async function GET() {
  const ctx = await getContext();
  if ("error" in ctx) return ctx.error;
  const db = getDb(), schoolId = ctx.membership.schoolId;
  const allocations = await db.select({
    classId: classes.id, className: classes.name, stream: classes.stream,
    grade: schoolGradeLevels.label, academicYearId: classes.academicYearId,
    academicYear: academicYears.name, subjectId: schoolSubjects.id,
    subjectName: schoolSubjects.name,
  }).from(classSubjects)
    .innerJoin(classes, eq(classSubjects.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
    .innerJoin(schoolSubjects, eq(classSubjects.subjectId, schoolSubjects.id))
    .where(ctx.teacherProfileId
      ? and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.teacherProfileId, ctx.teacherProfileId))
      : eq(classSubjects.schoolId, schoolId))
    .orderBy(asc(schoolGradeLevels.grade), asc(classes.name), asc(schoolSubjects.name));

  const termRows = await db.select({
    id: terms.id, name: terms.name, sequence: terms.sequence,
    academicYearId: terms.academicYearId, academicYear: academicYears.name,
  }).from(terms).innerJoin(academicYears, eq(terms.academicYearId, academicYears.id))
    .where(eq(academicYears.schoolId, schoolId)).orderBy(asc(terms.sequence));

  const schemeRows = await db.select({
    id: teacherSchemesOfWork.id, title: teacherSchemesOfWork.title,
    objectives: teacherSchemesOfWork.objectives, status: teacherSchemesOfWork.status,
    classId: teacherSchemesOfWork.classId, subjectId: teacherSchemesOfWork.subjectId,
    academicYearId: teacherSchemesOfWork.academicYearId, termId: teacherSchemesOfWork.termId,
    className: classes.name, stream: classes.stream, grade: schoolGradeLevels.label,
    subjectName: schoolSubjects.name, termName: terms.name,
    teacherProfileId: teacherSchemesOfWork.teacherProfileId,
    createdAt: teacherSchemesOfWork.createdAt,
  }).from(teacherSchemesOfWork)
    .innerJoin(classes, eq(teacherSchemesOfWork.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(schoolSubjects, eq(teacherSchemesOfWork.subjectId, schoolSubjects.id))
    .innerJoin(terms, eq(teacherSchemesOfWork.termId, terms.id))
    .where(ctx.teacherProfileId
      ? and(eq(teacherSchemesOfWork.schoolId, schoolId), eq(teacherSchemesOfWork.teacherProfileId, ctx.teacherProfileId))
      : eq(teacherSchemesOfWork.schoolId, schoolId))
    .orderBy(desc(teacherSchemesOfWork.createdAt));

  const allWeekRows = await db.select().from(teacherSchemeWeeks)
    .where(eq(teacherSchemeWeeks.schoolId, schoolId)).orderBy(asc(teacherSchemeWeeks.weekNumber));
  const visibleSchemeIds = new Set(schemeRows.map(row => row.id));
  const weekRows = allWeekRows.filter(row => visibleSchemeIds.has(row.schemeId));
  const lessonRows = await db.select({
    id: teacherLessonPlans.id, title: teacherLessonPlans.title, topic: teacherLessonPlans.topic,
    lessonDate: teacherLessonPlans.lessonDate, status: teacherLessonPlans.status,
    specificLearningOutcomes: teacherLessonPlans.specificLearningOutcomes,
    learningExperiences: teacherLessonPlans.learningExperiences, resources: teacherLessonPlans.resources,
    assessmentMethods: teacherLessonPlans.assessmentMethods, reflection: teacherLessonPlans.reflection,
    classId: teacherLessonPlans.classId, subjectId: teacherLessonPlans.subjectId,
    className: classes.name, stream: classes.stream, grade: schoolGradeLevels.label,
    subjectName: schoolSubjects.name, teacherProfileId: teacherLessonPlans.teacherProfileId,
  }).from(teacherLessonPlans)
    .innerJoin(classes, eq(teacherLessonPlans.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(schoolSubjects, eq(teacherLessonPlans.subjectId, schoolSubjects.id))
    .where(ctx.teacherProfileId
      ? and(eq(teacherLessonPlans.schoolId, schoolId), eq(teacherLessonPlans.teacherProfileId, ctx.teacherProfileId))
      : eq(teacherLessonPlans.schoolId, schoolId))
    .orderBy(desc(teacherLessonPlans.lessonDate));
  return NextResponse.json({ allocations, terms: termRows, schemes: schemeRows, weeks: weekRows, lessons: lessonRows,
    canManage: Boolean(ctx.teacherProfileId) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await getContext();
  if ("error" in ctx) return ctx.error;
  if (!ctx.teacherProfileId) return NextResponse.json({ error: "Only an assigned teacher can create or update planning records." }, { status: 403 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const db = getDb(), schoolId = ctx.membership.schoolId, teacherProfileId = ctx.teacherProfileId;
  const action = str(body.action, 40);

  if (action === "create_scheme" || action === "create_lesson") {
    const classId = str(body.classId, 64), subjectId = str(body.subjectId, 64);
    const [allocation] = await db.select({
      classId: classes.id, subjectId: schoolSubjects.id, academicYearId: classes.academicYearId,
    }).from(classSubjects).innerJoin(classes, eq(classSubjects.classId, classes.id))
      .innerJoin(schoolSubjects, eq(classSubjects.subjectId, schoolSubjects.id))
      .where(and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.classId, classId),
        eq(classSubjects.subjectId, subjectId), eq(classSubjects.teacherProfileId, teacherProfileId))).limit(1);
    if (!allocation) return NextResponse.json({ error: "Choose a class and subject allocated to your teacher account." }, { status: 403 });

    if (action === "create_scheme") {
      const termId = str(body.termId, 64), title = str(body.title, 180), objectives = str(body.objectives, 5000);
      const [term] = await db.select({ id: terms.id }).from(terms)
        .where(and(eq(terms.id, termId), eq(terms.academicYearId, allocation.academicYearId))).limit(1);
      if (!term || !title) return NextResponse.json({ error: "Select the matching academic term and enter a scheme title." }, { status: 400 });
      const [created] = await db.insert(teacherSchemesOfWork).values({
        schoolId, teacherProfileId, classId, subjectId, academicYearId: allocation.academicYearId,
        termId, title, objectives: objectives || null, createdBy: ctx.userId,
      }).returning({ id: teacherSchemesOfWork.id });
      return NextResponse.json({ success: true, id: created.id }, { status: 201 });
    }

    const lessonDate = str(body.lessonDate, 10), title = str(body.title, 180), topic = str(body.topic, 180);
    if (!validDate(lessonDate) || !title || !topic)
      return NextResponse.json({ error: "Enter a valid lesson date, title and topic." }, { status: 400 });
    const [created] = await db.insert(teacherLessonPlans).values({
      schoolId, teacherProfileId, classId, subjectId, academicYearId: allocation.academicYearId,
      lessonDate, title, topic, specificLearningOutcomes: str(body.outcomes, 5000) || null,
      learningExperiences: str(body.activities, 8000) || null, resources: str(body.resources, 4000) || null,
      assessmentMethods: str(body.assessmentMethods, 4000) || null, createdBy: ctx.userId,
    }).returning({ id: teacherLessonPlans.id });
    return NextResponse.json({ success: true, id: created.id }, { status: 201 });
  }

  if (action === "add_week") {
    const schemeId = str(body.schemeId, 64), topic = str(body.topic, 180);
    const weekNumber = Number(body.weekNumber);
    if (!schemeId || !topic || !Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > 60)
      return NextResponse.json({ error: "Enter a scheme, week number and topic." }, { status: 400 });
    const [scheme] = await db.select({ id: teacherSchemesOfWork.id }).from(teacherSchemesOfWork)
      .where(and(eq(teacherSchemesOfWork.id, schemeId), eq(teacherSchemesOfWork.schoolId, schoolId),
        eq(teacherSchemesOfWork.teacherProfileId, teacherProfileId))).limit(1);
    if (!scheme) return NextResponse.json({ error: "Scheme of work not found." }, { status: 404 });
    const startDate = str(body.startDate, 10), endDate = str(body.endDate, 10);
    if ((startDate && !validDate(startDate)) || (endDate && !validDate(endDate)) ||
      (startDate && endDate && endDate < startDate))
      return NextResponse.json({ error: "Enter valid week dates." }, { status: 400 });
    const [created] = await db.insert(teacherSchemeWeeks).values({
      schoolId, schemeId, weekNumber, topic, startDate: startDate || null, endDate: endDate || null,
      subtopic: str(body.subtopic, 180) || null, learningOutcomes: str(body.outcomes, 5000) || null,
      learningActivities: str(body.activities, 8000) || null, resources: str(body.resources, 4000) || null,
      assessmentMethods: str(body.assessmentMethods, 4000) || null, remarks: str(body.remarks, 3000) || null,
    }).returning({ id: teacherSchemeWeeks.id });
    return NextResponse.json({ success: true, id: created.id }, { status: 201 });
  }

  if (action === "update_lesson") {
    const id = str(body.id, 64), status = str(body.status, 20);
    if (!["planned", "taught", "not_taught"].includes(status))
      return NextResponse.json({ error: "Choose a valid lesson status." }, { status: 400 });
    const [updated] = await db.update(teacherLessonPlans).set({
      status: status as "planned" | "taught" | "not_taught",
      reflection: str(body.reflection, 5000) || null, updatedAt: new Date(),
    }).where(and(eq(teacherLessonPlans.id, id), eq(teacherLessonPlans.schoolId, schoolId),
      eq(teacherLessonPlans.teacherProfileId, teacherProfileId))).returning({ id: teacherLessonPlans.id });
    if (!updated) return NextResponse.json({ error: "Lesson plan not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unsupported planning action." }, { status: 400 });
}
