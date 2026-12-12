import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  assessmentAttachments, assessments, guardians, schoolMemberships,
  staffProfiles, studentEnrollments, studentGuardians, students,
} from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ attachmentId: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Sign in to access this file." }, { status: 401 });
  const { attachmentId } = await params;
  const db = getDb();
  const [membership] = await db.select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role })
    .from(schoolMemberships).where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) return NextResponse.json({ error: "Access denied." }, { status: 403 });
  const [file] = await db.select({
    id: assessmentAttachments.id, name: assessmentAttachments.fileName,
    contentType: assessmentAttachments.contentType, data: assessmentAttachments.fileDataBase64,
    schoolId: assessmentAttachments.schoolId, assessmentId: assessments.id,
    classId: assessments.classId, academicYearId: assessments.academicYearId,
    teacherProfileId: assessments.teacherProfileId, status: assessments.status,
  }).from(assessmentAttachments).innerJoin(assessments, eq(assessments.id, assessmentAttachments.assessmentId))
    .where(and(eq(assessmentAttachments.id, attachmentId), eq(assessmentAttachments.schoolId, membership.schoolId))).limit(1);
  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  let allowed = false;
  if (membership.role === "school_admin") allowed = true;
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
    if (learner) {
      const [enrollment] = await db.select({ id: studentEnrollments.id }).from(studentEnrollments).where(and(
        eq(studentEnrollments.studentId, learner.id), eq(studentEnrollments.schoolId, membership.schoolId),
        eq(studentEnrollments.classId, file.classId), eq(studentEnrollments.academicYearId, file.academicYearId),
        eq(studentEnrollments.status, "active"),
      )).limit(1);
      allowed = !!enrollment && file.status === "published";
    }
  }
  if (membership.role === "parent" && file.status === "published") {
    const parentRows = await db.select({ id: guardians.id }).from(guardians)
      .where(and(eq(guardians.userId, session.user.id), eq(guardians.schoolId, membership.schoolId)));
    for (const parent of parentRows) {
      const childRows = await db.select({ studentId: studentGuardians.studentId }).from(studentGuardians)
        .where(and(eq(studentGuardians.schoolId, membership.schoolId), eq(studentGuardians.guardianId, parent.id)));
      for (const child of childRows) {
        const [enrollment] = await db.select({ id: studentEnrollments.id }).from(studentEnrollments).where(and(
          eq(studentEnrollments.studentId, child.studentId), eq(studentEnrollments.schoolId, membership.schoolId),
          eq(studentEnrollments.classId, file.classId), eq(studentEnrollments.academicYearId, file.academicYearId),
          eq(studentEnrollments.status, "active"),
        )).limit(1);
        if (enrollment) { allowed = true; break; }
      }
      if (allowed) break;
    }
  }
  if (!allowed) return NextResponse.json({ error: "You do not have permission to access this attachment." }, { status: 403 });
  const bytes = Buffer.from(file.data, "base64");
  const safeName = encodeURIComponent(file.name).replace(/['()]/g, escape);
  return new NextResponse(bytes, { headers: {
    "Content-Type": file.contentType,
    "Content-Length": String(bytes.length),
    "Content-Disposition": "attachment; filename*=UTF-8''" + safeName,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  }});
}
