import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { sendStudentAndGuardianPush } from "@/lib/push";
import {
  academicYears, assessmentResults, assessmentSubmissions, assessments, classes, classSubjects,
  schoolGradeLevels, schoolMemberships, schoolSubjects, schools,
  staffProfiles, studentEnrollments, students,
} from "@/lib/db/schema";

export const dynamic = "force-dynamic";
const assessmentTypes = ["assignment", "quiz", "test", "exam", "project"] as const;

async function getContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const db = getDb();
  const [membership] = await db.select({
    schoolId: schoolMemberships.schoolId,
    schoolName: schools.name,
    role: schoolMemberships.role,
  }).from(schoolMemberships)
    .innerJoin(schools, eq(schools.id, schoolMemberships.schoolId))
    .where(and(
      eq(schoolMemberships.userId, session.user.id),
      eq(schoolMemberships.status, "active"),
    )).limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  if (membership.role !== "school_admin" && membership.role !== "teacher")
    return { error: NextResponse.json({ error: "Your account cannot manage assessments." }, { status: 403 }) } as const;
  let teacherProfileId: string | null = null;
  if (membership.role === "teacher") {
    const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles)
      .where(and(
        eq(staffProfiles.userId, session.user.id),
        eq(staffProfiles.schoolId, membership.schoolId),
        eq(staffProfiles.category, "teaching"),
        eq(staffProfiles.status, "active"),
      )).limit(1);
    if (!profile) return { error: NextResponse.json({ error: "Your active teaching profile was not found." }, { status: 403 }) } as const;
    teacherProfileId = profile.id;
  }
  return { userId: session.user.id, membership, teacherProfileId } as const;
}

function sanitizeRichText(value: string) {
  return value.slice(0, 12000)
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<!--([\s\S]*?)-->/g, "")
    .replace(/<\/?([a-z0-9]+)(?:\s+[^>]*)?>/gi, (tag, name: string) => {
      const allowed = ["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "h3", "blockquote", "div"];
      return allowed.includes(name.toLowerCase()) ? (tag.startsWith("</") ? "</" + name.toLowerCase() + ">" : "<" + name.toLowerCase() + ">") : "";
    });
}
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

async function canManageAssessment(db: ReturnType<typeof getDb>, assessmentId: string, schoolId: string, teacherProfileId: string | null) {
  const [assessment] = await db.select().from(assessments)
    .where(and(eq(assessments.id, assessmentId), eq(assessments.schoolId, schoolId))).limit(1);
  if (!assessment) return null;
  if (teacherProfileId && assessment.teacherProfileId !== teacherProfileId) return null;
  return assessment;
}

export async function GET(request: Request) {
  const ctx = await getContext();
  if ("error" in ctx) return ctx.error;
  const db = getDb();
  const schoolId = ctx.membership.schoolId;
  const allocations = await db.select({
    classId: classes.id,
    className: classes.name,
    stream: classes.stream,
    grade: schoolGradeLevels.label,
    academicYearId: classes.academicYearId,
    academicYear: academicYears.name,
    subjectId: schoolSubjects.id,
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

  const assessmentRows = await db.select({
    id: assessments.id,
    title: assessments.title,
    description: assessments.description,
    type: assessments.assessmentType,
    totalMarks: assessments.totalMarks,
    dueDate: assessments.dueDate,
    status: assessments.status,
    classId: assessments.classId,
    subjectId: assessments.subjectId,
    academicYearId: assessments.academicYearId,
    className: classes.name,
    stream: classes.stream,
    grade: schoolGradeLevels.label,
    subjectName: schoolSubjects.name,
    createdAt: assessments.createdAt,
  }).from(assessments)
    .innerJoin(classes, eq(assessments.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(schoolSubjects, eq(assessments.subjectId, schoolSubjects.id))
    .where(ctx.teacherProfileId
      ? and(eq(assessments.schoolId, schoolId), eq(assessments.teacherProfileId, ctx.teacherProfileId))
      : eq(assessments.schoolId, schoolId))
    .orderBy(desc(assessments.createdAt));

  const assessmentId = new URL(request.url).searchParams.get("assessmentId") || "";
  if (!assessmentId) return NextResponse.json({
    school: { name: ctx.membership.schoolName },
    allocations,
    assessments: assessmentRows,
  }, { headers: { "Cache-Control": "no-store" } });

  const selected = assessmentRows.find(item => item.id === assessmentId);
  if (!selected) return NextResponse.json({ error: "Assessment not found in your workspace." }, { status: 404 });
  const learners = await db.select({
    studentId: students.id,
    enrollmentId: studentEnrollments.id,
    fullName: students.fullName,
    admissionNumber: students.admissionNumber,
    marksAwarded: assessmentResults.marksAwarded,
    feedback: assessmentResults.feedback,
  }).from(studentEnrollments)
    .innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .leftJoin(assessmentResults, and(
      eq(assessmentResults.assessmentId, assessmentId),
      eq(assessmentResults.studentId, students.id),
    ))
    .where(and(
      eq(studentEnrollments.schoolId, schoolId),
      eq(studentEnrollments.classId, selected.classId),
      eq(studentEnrollments.academicYearId, selected.academicYearId),
      eq(studentEnrollments.status, "active"),
      eq(students.status, "active"),
    )).orderBy(asc(students.fullName));
  return NextResponse.json({
    school: { name: ctx.membership.schoolName },
    allocations,
    assessments: assessmentRows,
    selectedAssessment: selected,
    learners,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await getContext();
  if ("error" in ctx) return ctx.error;
  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const db = getDb();
  const schoolId = ctx.membership.schoolId;
  const action = typeof body.action === "string" ? body.action : "";

  if (action === "create") {
    const classId = typeof body.classId === "string" ? body.classId : "";
    const subjectId = typeof body.subjectId === "string" ? body.subjectId : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? sanitizeRichText(body.description) : "";
    const type = typeof body.type === "string" ? body.type : "";
    const totalMarks = Number(body.totalMarks);
    const dueDate = typeof body.dueDate === "string" && body.dueDate ? body.dueDate : null;
    if (!classId || !subjectId || !title || title.length > 180 ||
      !assessmentTypes.includes(type as typeof assessmentTypes[number]) ||
      !Number.isInteger(totalMarks) || totalMarks < 1 || totalMarks > 10000 ||
      (dueDate !== null && !validDate(dueDate))) {
      return NextResponse.json({ error: "Complete the title, class, subject, type and valid maximum marks." }, { status: 400 });
    }
    const [allocation] = await db.select({
      classId: classes.id,
      subjectId: schoolSubjects.id,
      academicYearId: classes.academicYearId,
    }).from(classSubjects)
      .innerJoin(classes, eq(classSubjects.classId, classes.id))
      .innerJoin(schoolSubjects, eq(classSubjects.subjectId, schoolSubjects.id))
      .where(and(
        eq(classSubjects.schoolId, schoolId),
        eq(classSubjects.classId, classId),
        eq(classSubjects.subjectId, subjectId),
        ...(ctx.teacherProfileId ? [eq(classSubjects.teacherProfileId, ctx.teacherProfileId)] : []),
      )).limit(1);
    if (!allocation) return NextResponse.json({ error: "Choose a class and subject allocated to your account." }, { status: 403 });
    const [created] = await db.insert(assessments).values({
      schoolId,
      classId,
      subjectId,
      teacherProfileId: ctx.teacherProfileId,
      academicYearId: allocation.academicYearId,
      title,
      description: description || null,
      assessmentType: type as typeof assessmentTypes[number],
      totalMarks,
      dueDate,
      status: "draft",
      createdBy: ctx.userId,
    }).returning({ id: assessments.id });
    return NextResponse.json({ success: true, assessmentId: created.id }, { status: 201 });
  }

  const assessmentId = typeof body.assessmentId === "string" ? body.assessmentId : "";
  if (!assessmentId) return NextResponse.json({ error: "Assessment is required." }, { status: 400 });
  const assessment = await canManageAssessment(db, assessmentId, schoolId, ctx.teacherProfileId);
  if (!assessment) return NextResponse.json({ error: "Assessment not found or not assigned to you." }, { status: 404 });

  if (action === "publish") {
    if (assessment.status === "closed") return NextResponse.json({ error: "Closed assessments cannot be published." }, { status: 400 });
    await db.update(assessments).set({ status: "published", updatedAt: new Date() }).where(and(eq(assessments.id, assessmentId), eq(assessments.schoolId, schoolId)));
    const enrolled = await db.select({ studentId: studentEnrollments.studentId }).from(studentEnrollments)
      .innerJoin(students, eq(studentEnrollments.studentId, students.id))
      .where(and(eq(studentEnrollments.schoolId, schoolId), eq(studentEnrollments.classId, assessment.classId),
        eq(studentEnrollments.academicYearId, assessment.academicYearId), eq(studentEnrollments.status, "active"), eq(students.status, "active")));
    await sendStudentAndGuardianPush(schoolId, enrolled.map(row => row.studentId), "assignment", {
      title: "New " + assessment.assessmentType, body: assessment.title + " has been published.",
      url: "/", tag: "darasani-assessment-" + assessment.id,
    });
    return NextResponse.json({ success: true, status: "published" });
  }

  if (action === "save_results") {
    if (!Array.isArray(body.records) || body.records.length > 500)
      return NextResponse.json({ error: "Provide valid learner results." }, { status: 400 });
    const records = body.records as Array<{ studentId?: unknown; marksAwarded?: unknown; feedback?: unknown }>;
    if (records.some(item => typeof item.studentId !== "string" ||
      typeof item.marksAwarded !== "number" || !Number.isInteger(item.marksAwarded) || Number(item.marksAwarded) < 0 ||
      Number(item.marksAwarded) > assessment.totalMarks ||
      (item.feedback !== undefined && typeof item.feedback !== "string"))) {
      return NextResponse.json({ error: "Marks must be whole numbers between zero and the assessment maximum." }, { status: 400 });
    }
    const ids = records.map(item => item.studentId as string);
    if (new Set(ids).size !== ids.length) return NextResponse.json({ error: "Duplicate learner results were submitted." }, { status: 400 });
    if (!ids.length) return NextResponse.json({ error: "Enter at least one learner mark." }, { status: 400 });
    const enrollments = await db.select({
      studentId: studentEnrollments.studentId,
      enrollmentId: studentEnrollments.id,
    }).from(studentEnrollments)
      .innerJoin(students, eq(studentEnrollments.studentId, students.id))
      .where(and(
        eq(studentEnrollments.schoolId, schoolId),
        eq(studentEnrollments.classId, assessment.classId),
        eq(studentEnrollments.academicYearId, assessment.academicYearId),
        eq(studentEnrollments.status, "active"),
        eq(students.status, "active"),
        inArray(studentEnrollments.studentId, ids),
      ));
    if (enrollments.length !== ids.length)
      return NextResponse.json({ error: "One or more learners are not actively enrolled in this assessment class." }, { status: 400 });
    try {
      await db.transaction(async tx => {
        for (const item of records) {
          const enrollment = enrollments.find(row => row.studentId === item.studentId);
          if (!enrollment) throw new Error("Enrollment missing");
          await tx.insert(assessmentResults).values({
            schoolId,
            assessmentId,
            studentId: item.studentId as string,
            enrollmentId: enrollment.enrollmentId,
            marksAwarded: Number(item.marksAwarded),
            feedback: typeof item.feedback === "string" ? item.feedback.trim().slice(0, 1500) || null : null,
            enteredBy: ctx.userId,
          }).onConflictDoUpdate({
            target: [assessmentResults.assessmentId, assessmentResults.studentId],
            set: {
              enrollmentId: enrollment.enrollmentId,
              marksAwarded: Number(item.marksAwarded),
              feedback: typeof item.feedback === "string" ? item.feedback.trim().slice(0, 1500) || null : null,
              enteredBy: ctx.userId,
              updatedAt: new Date(),
            },
          });
        }
      });
      await db.update(assessmentSubmissions).set({ status: "marked", updatedAt: new Date() }).where(and(eq(assessmentSubmissions.assessmentId, assessmentId), inArray(assessmentSubmissions.studentId, ids)));
      await sendStudentAndGuardianPush(schoolId, ids, "result", {
        title: "Assessment results published", body: "Your marks for " + assessment.title + " are now available.",
        url: "/", tag: "darasani-result-" + assessment.id,
      });
      const feedbackStudentIds = records
        .filter(item => typeof item.feedback === "string" && item.feedback.trim())
        .map(item => item.studentId as string);
      if (feedbackStudentIds.length) {
        await sendStudentAndGuardianPush(schoolId, feedbackStudentIds, "feedback", {
          title: "Teacher feedback available", body: "New feedback is available for " + assessment.title + ".",
          url: "/", tag: "darasani-feedback-" + assessment.id,
        });
      }
      return NextResponse.json({ success: true, saved: records.length });
    } catch (error) {
      console.error("[assessments] Result save failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
      return NextResponse.json({ error: "Results could not be saved. Reload the assessment and try again." }, { status: 500 });
    }
  }

  return NextResponse.json({ error: "Unsupported assessment action." }, { status: 400 });
}
