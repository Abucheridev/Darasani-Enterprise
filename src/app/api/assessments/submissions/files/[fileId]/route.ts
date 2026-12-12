import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { assessmentSubmissionFiles, assessmentSubmissions, assessments, schoolMemberships, staffProfiles, students } from "@/lib/db/schema";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Sign in to access this file." }, { status: 401 });
  const { fileId } = await params;
  const db = getDb();
  const [membership] = await db.select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role })
    .from(schoolMemberships).where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) return NextResponse.json({ error: "Access denied." }, { status: 403 });
  const [file] = await db.select({
    name: assessmentSubmissionFiles.fileName, contentType: assessmentSubmissionFiles.contentType,
    data: assessmentSubmissionFiles.fileDataBase64, studentId: assessmentSubmissions.studentId,
    assessmentId: assessments.id, teacherProfileId: assessments.teacherProfileId,
  }).from(assessmentSubmissionFiles).innerJoin(assessmentSubmissions, eq(assessmentSubmissions.id, assessmentSubmissionFiles.submissionId))
    .innerJoin(assessments, eq(assessments.id, assessmentSubmissions.assessmentId))
    .where(and(eq(assessmentSubmissionFiles.id, fileId), eq(assessmentSubmissionFiles.schoolId, membership.schoolId))).limit(1);
  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  let allowed = membership.role === "school_admin";
  if (membership.role === "teacher") {
    const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles).where(and(
      eq(staffProfiles.userId, session.user.id), eq(staffProfiles.schoolId, membership.schoolId),
      eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"),
    )).limit(1);
    allowed = !!profile && profile.id === file.teacherProfileId;
  }
  if (membership.role === "student") {
    const [learner] = await db.select({ id: students.id }).from(students).where(and(
      eq(students.userId, session.user.id), eq(students.schoolId, membership.schoolId),
    )).limit(1);
    allowed = !!learner && learner.id === file.studentId;
  }
  if (!allowed) return NextResponse.json({ error: "You do not have permission to access this file." }, { status: 403 });
  const safeName = encodeURIComponent(file.name).replace(/['()]/g, escape);
  return new NextResponse(Buffer.from(file.data, "base64"), { headers: {
    "Content-Type": file.contentType, "Content-Disposition": "attachment; filename*=UTF-8''" + safeName,
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  }});
}
