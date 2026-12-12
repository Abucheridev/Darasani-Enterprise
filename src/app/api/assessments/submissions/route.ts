import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, asc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  assessmentResults, assessmentSubmissionFiles, assessmentSubmissions, assessments,
  schoolMemberships, staffProfiles, students, studentEnrollments,
} from "@/lib/db/schema";

export const dynamic = "force-dynamic";
const MAX_FILE_SIZE = 3 * 1024 * 1024;
const allowed: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "application/msword": [".doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "application/vnd.ms-excel": [".xls"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "application/vnd.ms-powerpoint": [".ppt"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
  "image/png": [".png"], "image/jpeg": [".jpg", ".jpeg"], "image/webp": [".webp"],
};
async function context() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { response: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const db = getDb();
  const [membership] = await db.select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role })
    .from(schoolMemberships).where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) return { response: NextResponse.json({ error: "Active school membership required." }, { status: 403 }) } as const;
  return { db, userId: session.user.id, membership } as const;
}
async function teacherOwns(db: ReturnType<typeof getDb>, assessmentId: string, schoolId: string, userId: string, role: string) {
  const [assessment] = await db.select({ id: assessments.id, teacherProfileId: assessments.teacherProfileId })
    .from(assessments).where(and(eq(assessments.id, assessmentId), eq(assessments.schoolId, schoolId))).limit(1);
  if (!assessment) return false;
  if (role === "school_admin") return true;
  if (role !== "teacher") return false;
  const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles).where(and(
    eq(staffProfiles.userId, userId), eq(staffProfiles.schoolId, schoolId),
    eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"),
  )).limit(1);
  return !!profile && profile.id === assessment.teacherProfileId;
}
export async function GET(request: Request) {
  const ctx = await context();
  if ("response" in ctx) return ctx.response;
  if (ctx.membership.role !== "teacher" && ctx.membership.role !== "school_admin")
    return NextResponse.json({ error: "Only teachers and school administrators can review submissions." }, { status: 403 });
  const assessmentId = new URL(request.url).searchParams.get("assessmentId") || "";
  if (!assessmentId || !await teacherOwns(ctx.db, assessmentId, ctx.membership.schoolId, ctx.userId, ctx.membership.role))
    return NextResponse.json({ error: "Assessment not found or access denied." }, { status: 404 });
  const rows = await ctx.db.select({
    submissionId: assessmentSubmissions.id, studentId: students.id, learnerName: students.fullName,
    admissionNumber: students.admissionNumber, answerText: assessmentSubmissions.answerText,
    status: assessmentSubmissions.status, submittedAt: assessmentSubmissions.submittedAt,
    reviewNote: assessmentSubmissions.reviewNote, marksAwarded: assessmentResults.marksAwarded,
    feedback: assessmentResults.feedback,
  }).from(assessmentSubmissions)
    .innerJoin(students, eq(students.id, assessmentSubmissions.studentId))
    .leftJoin(assessmentResults, and(eq(assessmentResults.assessmentId, assessmentId), eq(assessmentResults.studentId, students.id)))
    .where(and(eq(assessmentSubmissions.assessmentId, assessmentId), eq(assessmentSubmissions.schoolId, ctx.membership.schoolId)))
    .orderBy(asc(students.fullName));
  const ids = rows.map(row => row.submissionId);
  const files = ids.length ? await ctx.db.select({
    id: assessmentSubmissionFiles.id, submissionId: assessmentSubmissionFiles.submissionId,
    fileName: assessmentSubmissionFiles.fileName, fileSize: assessmentSubmissionFiles.fileSize,
  }).from(assessmentSubmissionFiles).where(eq(assessmentSubmissionFiles.schoolId, ctx.membership.schoolId)) : [];
  return NextResponse.json({ submissions: rows.map(row => ({ ...row, files: files.filter(file => file.submissionId === row.submissionId) })) }, { headers: { "Cache-Control": "no-store" } });
}
export async function POST(request: Request) {
  const ctx = await context();
  if ("response" in ctx) return ctx.response;
  if (ctx.membership.role === "teacher" || ctx.membership.role === "school_admin") {
    let body: { action?: string; assessmentId?: string; submissionId?: string; note?: string };
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
    if (body.action !== "return" || !body.assessmentId || !body.submissionId)
      return NextResponse.json({ error: "Unsupported review action." }, { status: 400 });
    if (!await teacherOwns(ctx.db, body.assessmentId, ctx.membership.schoolId, ctx.userId, ctx.membership.role))
      return NextResponse.json({ error: "Assessment not found or access denied." }, { status: 404 });
    const note = (body.note || "").trim().slice(0, 1500);
    const [updated] = await ctx.db.update(assessmentSubmissions).set({
      status: "returned", reviewNote: note || "Please review the teacher's feedback and resubmit.",
      updatedAt: new Date(),
    }).where(and(
      eq(assessmentSubmissions.id, body.submissionId),
      eq(assessmentSubmissions.assessmentId, body.assessmentId),
      eq(assessmentSubmissions.schoolId, ctx.membership.schoolId),
    )).returning({ id: assessmentSubmissions.id });
    if (!updated) return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  }
  if (ctx.membership.role !== "student")
    return NextResponse.json({ error: "Only students can submit assignment work." }, { status: 403 });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "Invalid submission form." }, { status: 400 }); }
  const assessmentId = String(form.get("assessmentId") || "");
  const answerText = String(form.get("answerText") || "").trim().slice(0, 12000);
  if (!assessmentId || (!answerText && !form.getAll("files").length))
    return NextResponse.json({ error: "Write an answer or attach at least one file." }, { status: 400 });
  const [assessment] = await ctx.db.select({
    id: assessments.id, dueDate: assessments.dueDate, status: assessments.status,
    classId: assessments.classId, academicYearId: assessments.academicYearId,
  }).from(assessments).where(and(
    eq(assessments.id, assessmentId), eq(assessments.schoolId, ctx.membership.schoolId),
    eq(assessments.status, "published"),
  )).limit(1);
  if (!assessment) return NextResponse.json({ error: "This assignment is not available for submission." }, { status: 404 });
  const [learner] = await ctx.db.select({ id: students.id }).from(students).where(and(
    eq(students.userId, ctx.userId), eq(students.schoolId, ctx.membership.schoolId), eq(students.status, "active"),
  )).limit(1);
  if (!learner) return NextResponse.json({ error: "Your active learner record was not found." }, { status: 403 });
  const [enrollment] = await ctx.db.select({ id: studentEnrollments.id }).from(studentEnrollments).where(and(
    eq(studentEnrollments.studentId, learner.id), eq(studentEnrollments.schoolId, ctx.membership.schoolId),
    eq(studentEnrollments.classId, assessment.classId), eq(studentEnrollments.academicYearId, assessment.academicYearId),
    eq(studentEnrollments.status, "active"),
  )).limit(1);
  if (!enrollment) return NextResponse.json({ error: "You are not enrolled in this assignment's class." }, { status: 403 });
  const [existing] = await ctx.db.select({ status: assessmentSubmissions.status }).from(assessmentSubmissions).where(and(
    eq(assessmentSubmissions.assessmentId, assessmentId), eq(assessmentSubmissions.studentId, learner.id),
  )).limit(1);
  if (existing && existing.status !== "returned")
    return NextResponse.json({ error: "Your work has already been submitted. You can resubmit after your teacher returns it for correction." }, { status: 409 });
  const files = form.getAll("files").filter((item): item is File => item instanceof File);
  if (files.length > 5) return NextResponse.json({ error: "You can attach up to five files." }, { status: 400 });
  for (const file of files) {
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf("."));
    if (!allowed[file.type]?.includes(ext)) return NextResponse.json({ error: "Unsupported file type: " + file.name }, { status: 400 });
    if (!file.size || file.size > MAX_FILE_SIZE) return NextResponse.json({ error: "Each file must be 3 MB or smaller: " + file.name }, { status: 400 });
  }
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date());
  const late = !!assessment.dueDate && today > assessment.dueDate;
  const [submission] = await ctx.db.insert(assessmentSubmissions).values({
    schoolId: ctx.membership.schoolId, assessmentId, studentId: learner.id, enrollmentId: enrollment.id,
    answerText: answerText || null, status: late ? "late" : "submitted", submittedAt: new Date(),
    reviewNote: null, updatedAt: new Date(),
  }).onConflictDoUpdate({
    target: [assessmentSubmissions.assessmentId, assessmentSubmissions.studentId],
    set: { enrollmentId: enrollment.id, answerText: answerText || null, status: late ? "late" : "submitted",
      submittedAt: new Date(), reviewNote: null, updatedAt: new Date() },
  }).returning({ id: assessmentSubmissions.id });
  await ctx.db.delete(assessmentSubmissionFiles).where(eq(assessmentSubmissionFiles.submissionId, submission.id));
  for (const file of files) {
    const bytes = Buffer.from(await file.arrayBuffer());
    await ctx.db.insert(assessmentSubmissionFiles).values({
      schoolId: ctx.membership.schoolId, submissionId: submission.id,
      fileName: file.name.replace(/[\r\n"]/g, "_").slice(0, 255), contentType: file.type,
      fileSize: file.size, fileDataBase64: bytes.toString("base64"),
    });
  }
  return NextResponse.json({ success: true, status: late ? "late" : "submitted" }, { status: 201 });
}
