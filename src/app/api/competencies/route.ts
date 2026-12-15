import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  classes, classSubjects, guardians, schoolGradeLevels, schoolMemberships,
  schoolSubjects, schools, staffProfiles, studentEnrollments, studentGuardians, students,
} from "@/lib/db/schema";
import { learnerCompetencyRecords } from "@/lib/db/competency-schema";

export const dynamic = "force-dynamic";

const competencies = [
  { code: "communication_collaboration", label: "Communication and collaboration" },
  { code: "critical_thinking_problem_solving", label: "Critical thinking and problem solving" },
  { code: "creativity_imagination", label: "Creativity and imagination" },
  { code: "citizenship", label: "Citizenship" },
  { code: "digital_literacy", label: "Digital literacy" },
  { code: "learning_to_learn", label: "Learning to learn" },
  { code: "self_efficacy", label: "Self-efficacy" },
] as const;
const levels = ["emerging", "developing", "proficient", "exceeding"] as const;
const evidenceTypes = ["observation", "project", "practical", "presentation", "written_work", "performance", "peer_activity", "other"] as const;

async function context() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const db = getDb();
  const [membership] = await db.select({
    schoolId: schoolMemberships.schoolId,
    schoolName: schools.name,
    role: schoolMemberships.role,
  }).from(schoolMemberships).innerJoin(schools, eq(schools.id, schoolMemberships.schoolId))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active")))
    .limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  if (!["school_admin", "teacher", "student", "parent"].includes(membership.role))
    return { error: NextResponse.json({ error: "Your account cannot access learner portfolios." }, { status: 403 }) } as const;
  return { db, userId: session.user.id, membership } as const;
}

export async function GET() {
  const ctx = await context();
  if ("error" in ctx) return ctx.error;
  const { db, membership, userId } = ctx;
  const schoolId = membership.schoolId;
  let learnerIds: string[] = [];
  let allocations: { classId: string; subjectId: string; className: string; subjectName: string; grade: string; academicYearId: string }[] = [];

  if (membership.role === "student") {
    const rows = await db.select({ id: students.id }).from(students)
      .where(and(eq(students.userId, userId), eq(students.schoolId, schoolId))).limit(1);
    learnerIds = rows.map(row => row.id);
  } else if (membership.role === "parent") {
    const guardianRows = await db.select({ id: guardians.id }).from(guardians)
      .where(and(eq(guardians.userId, userId), eq(guardians.schoolId, schoolId)));
    const guardianIds = guardianRows.map(row => row.id);
    if (guardianIds.length) {
      const links = await db.select({ studentId: studentGuardians.studentId }).from(studentGuardians)
        .where(and(eq(studentGuardians.schoolId, schoolId), inArray(studentGuardians.guardianId, guardianIds)));
      learnerIds = [...new Set(links.map(row => row.studentId))];
    }
  } else {
    let teacherProfileId: string | null = null;
    if (membership.role === "teacher") {
      const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles)
        .where(and(eq(staffProfiles.userId, userId), eq(staffProfiles.schoolId, schoolId),
          eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"))).limit(1);
      if (!profile) return NextResponse.json({ error: "Your active teaching profile was not found." }, { status: 403 });
      teacherProfileId = profile.id;
    }
    allocations = await db.select({
      classId: classes.id, subjectId: schoolSubjects.id, className: classes.name,
      subjectName: schoolSubjects.name, grade: schoolGradeLevels.label, academicYearId: classes.academicYearId,
    }).from(classSubjects).innerJoin(classes, eq(classSubjects.classId, classes.id))
      .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
      .innerJoin(schoolSubjects, eq(classSubjects.subjectId, schoolSubjects.id))
      .where(teacherProfileId
        ? and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.teacherProfileId, teacherProfileId))
        : eq(classSubjects.schoolId, schoolId))
      .orderBy(asc(schoolGradeLevels.grade), asc(classes.name), asc(schoolSubjects.name));
    if (membership.role === "school_admin") {
      const enrollments = await db.select({ studentId: students.id }).from(studentEnrollments)
        .innerJoin(students, eq(studentEnrollments.studentId, students.id))
        .where(and(eq(studentEnrollments.schoolId, schoolId), eq(studentEnrollments.status, "active"), eq(students.status, "active")));
      learnerIds = [...new Set(enrollments.map(row => row.studentId))];
    } else {
      const classIds = [...new Set(allocations.map(row => row.classId))];
      if (classIds.length) {
        const enrollments = await db.select({ studentId: students.id }).from(studentEnrollments)
          .innerJoin(students, eq(studentEnrollments.studentId, students.id))
          .where(and(eq(studentEnrollments.schoolId, schoolId), inArray(studentEnrollments.classId, classIds),
            eq(studentEnrollments.status, "active"), eq(students.status, "active")));
        learnerIds = [...new Set(enrollments.map(row => row.studentId))];
      }
    }
  }

  const learners = learnerIds.length ? await db.select({
    id: students.id, name: students.fullName, admissionNumber: students.admissionNumber,
    enrollmentId: studentEnrollments.id, classId: studentEnrollments.classId,
    className: classes.name, grade: schoolGradeLevels.label,
  }).from(students).innerJoin(studentEnrollments, and(
    eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.status, "active"),
    eq(studentEnrollments.schoolId, schoolId),
  )).innerJoin(classes, eq(studentEnrollments.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(studentEnrollments.gradeLevelId, schoolGradeLevels.id))
    .where(and(eq(students.schoolId, schoolId), inArray(students.id, learnerIds)))
    .orderBy(asc(students.fullName)) : [];

  const recordRows = learnerIds.length ? await db.select({
    id: learnerCompetencyRecords.id,
    studentId: learnerCompetencyRecords.studentId,
    learnerName: students.fullName,
    admissionNumber: students.admissionNumber,
    className: classes.name,
    grade: schoolGradeLevels.label,
    subjectName: schoolSubjects.name,
    competencyCode: learnerCompetencyRecords.competencyCode,
    achievementLevel: learnerCompetencyRecords.achievementLevel,
    evidenceType: learnerCompetencyRecords.evidenceType,
    title: learnerCompetencyRecords.title,
    evidenceDescription: learnerCompetencyRecords.evidenceDescription,
    teacherComment: learnerCompetencyRecords.teacherComment,
    nextSteps: learnerCompetencyRecords.nextSteps,
    publicationStatus: learnerCompetencyRecords.publicationStatus,
    createdAt: learnerCompetencyRecords.createdAt,
    publishedAt: learnerCompetencyRecords.publishedAt,
  }).from(learnerCompetencyRecords)
    .innerJoin(students, eq(learnerCompetencyRecords.studentId, students.id))
    .innerJoin(classes, eq(learnerCompetencyRecords.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(schoolSubjects, eq(learnerCompetencyRecords.subjectId, schoolSubjects.id))
    .where(and(eq(learnerCompetencyRecords.schoolId, schoolId),
      inArray(learnerCompetencyRecords.studentId, learnerIds),
      ...(["student", "parent"].includes(membership.role) ? [eq(learnerCompetencyRecords.publicationStatus, "published")] : [])))
    .orderBy(desc(learnerCompetencyRecords.createdAt)).limit(500) : [];

  return NextResponse.json({
    role: membership.role, schoolName: membership.schoolName,
    competencies, levels, evidenceTypes, allocations, learners, records: recordRows,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await context();
  if ("error" in ctx) return ctx.error;
  if (ctx.membership.role !== "teacher")
    return NextResponse.json({ error: "Only teachers can create competency evidence records." }, { status: 403 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const value = (key: string, max: number) => typeof body[key] === "string" ? (body[key] as string).trim().slice(0, max) : "";
  const classId = value("classId", 64), subjectId = value("subjectId", 64), studentId = value("studentId", 64);
  const competencyCode = value("competencyCode", 48), achievementLevel = value("achievementLevel", 24);
  const evidenceType = value("evidenceType", 32), title = value("title", 180);
  const evidenceDescription = value("evidenceDescription", 5000);
  const teacherComment = value("teacherComment", 3000), nextSteps = value("nextSteps", 3000);
  const publish = body.publish === true;
  if (!classId || !subjectId || !studentId || !title || !evidenceDescription ||
    !competencies.some(item => item.code === competencyCode) ||
    !levels.includes(achievementLevel as typeof levels[number]) ||
    !evidenceTypes.includes(evidenceType as typeof evidenceTypes[number]))
    return NextResponse.json({ error: "Complete all required fields and select valid competency, level and evidence type." }, { status: 400 });

  const db = ctx.db, schoolId = ctx.membership.schoolId;
  const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles)
    .where(and(eq(staffProfiles.userId, ctx.userId), eq(staffProfiles.schoolId, schoolId),
      eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"))).limit(1);
  if (!profile) return NextResponse.json({ error: "Your active teaching profile was not found." }, { status: 403 });

  const [allocation] = await db.select({ classId: classes.id, subjectId: schoolSubjects.id })
    .from(classSubjects).innerJoin(classes, eq(classSubjects.classId, classes.id))
    .innerJoin(schoolSubjects, eq(classSubjects.subjectId, schoolSubjects.id))
    .where(and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.teacherProfileId, profile.id),
      eq(classSubjects.classId, classId), eq(classSubjects.subjectId, subjectId))).limit(1);
  if (!allocation) return NextResponse.json({ error: "You can only assess a class and subject assigned to you." }, { status: 403 });

  const [enrollment] = await db.select({ id: studentEnrollments.id }).from(studentEnrollments)
    .innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .where(and(eq(studentEnrollments.schoolId, schoolId), eq(studentEnrollments.studentId, studentId),
      eq(studentEnrollments.classId, classId), eq(studentEnrollments.status, "active"),
      eq(students.status, "active"))).limit(1);
  if (!enrollment) return NextResponse.json({ error: "Select a learner actively enrolled in this class." }, { status: 400 });

  const [created] = await db.insert(learnerCompetencyRecords).values({
    schoolId, studentId, enrollmentId: enrollment.id, classId, subjectId,
    competencyCode, achievementLevel, evidenceType, title, evidenceDescription,
    teacherComment: teacherComment || null, nextSteps: nextSteps || null,
    publicationStatus: publish ? "published" : "draft",
    publishedAt: publish ? new Date() : null, assessedBy: ctx.userId,
  }).returning({ id: learnerCompetencyRecords.id });
  return NextResponse.json({ success: true, id: created.id }, { status: 201 });
}
