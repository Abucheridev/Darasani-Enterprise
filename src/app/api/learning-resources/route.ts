import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  classes, classSubjects, schoolGradeLevels, schoolMemberships, schoolSubjects,
  schools, staffProfiles, studentEnrollments, students,
} from "@/lib/db/schema";
import { learningResources } from "@/lib/db/learning-resources-schema";

export const dynamic = "force-dynamic";
const resourceTypes = ["note", "link", "document", "video", "revision"] as const;

async function context() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const db = getDb();
  const [membership] = await db.select({
    schoolId: schoolMemberships.schoolId, schoolName: schools.name, role: schoolMemberships.role,
  }).from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active")))
    .limit(1);
  if (!membership || !["school_admin", "teacher", "student"].includes(membership.role))
    return { error: NextResponse.json({ error: "Your account cannot access learning resources." }, { status: 403 }) } as const;
  let teacherProfileId: string | null = null;
  let studentClassId: string | null = null;
  if (membership.role === "teacher") {
    const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles)
      .where(and(eq(staffProfiles.userId, session.user.id), eq(staffProfiles.schoolId, membership.schoolId),
        eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"))).limit(1);
    if (!profile) return { error: NextResponse.json({ error: "Your active teaching profile was not found." }, { status: 403 }) } as const;
    teacherProfileId = profile.id;
  }
  if (membership.role === "student") {
    const [enrollment] = await db.select({ classId: studentEnrollments.classId }).from(studentEnrollments)
      .innerJoin(students, eq(studentEnrollments.studentId, students.id))
      .where(and(eq(students.userId, session.user.id), eq(students.schoolId, membership.schoolId),
        eq(students.status, "active"), eq(studentEnrollments.status, "active"))).limit(1);
    studentClassId = enrollment?.classId ?? null;
  }
  return { userId: session.user.id, membership, teacherProfileId, studentClassId } as const;
}

export async function GET() {
  const ctx = await context();
  if ("error" in ctx) return ctx.error;
  const db = getDb(), schoolId = ctx.membership.schoolId;
  const filters = [eq(learningResources.schoolId, schoolId)];
  if (ctx.membership.role === "student") {
    if (!ctx.studentClassId) return NextResponse.json({ resources: [], subjects: [], canManage: false }, { headers: { "Cache-Control": "no-store" } });
    filters.push(eq(learningResources.classId, ctx.studentClassId), eq(learningResources.publicationStatus, "published"));
  } else if (ctx.membership.role === "teacher") {
    filters.push(eq(learningResources.teacherProfileId, ctx.teacherProfileId!));
  }
  const [resources, allocations] = await Promise.all([
    db.select({
      id: learningResources.id, title: learningResources.title, description: learningResources.description,
      type: learningResources.resourceType, content: learningResources.content, url: learningResources.resourceUrl,
      status: learningResources.publicationStatus, publishedAt: learningResources.publishedAt,
      createdAt: learningResources.createdAt, classId: classes.id, className: classes.name,
      grade: schoolGradeLevels.label, subjectId: schoolSubjects.id, subject: schoolSubjects.name,
    }).from(learningResources)
      .innerJoin(classes, eq(learningResources.classId, classes.id))
      .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
      .innerJoin(schoolSubjects, eq(learningResources.subjectId, schoolSubjects.id))
      .where(and(...filters)).orderBy(desc(learningResources.createdAt)).limit(200),
    ctx.membership.role === "student" ? Promise.resolve([]) : db.select({
      classId: classes.id, className: classes.name, grade: schoolGradeLevels.label,
      subjectId: schoolSubjects.id, subject: schoolSubjects.name,
    }).from(classSubjects).innerJoin(classes, eq(classSubjects.classId, classes.id))
      .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
      .innerJoin(schoolSubjects, eq(classSubjects.subjectId, schoolSubjects.id))
      .where(ctx.teacherProfileId
        ? and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.teacherProfileId, ctx.teacherProfileId))
        : eq(classSubjects.schoolId, schoolId))
      .orderBy(asc(schoolGradeLevels.grade), asc(classes.name), asc(schoolSubjects.name)),
  ]);
  return NextResponse.json({
    resources, allocations, canManage: ctx.membership.role === "teacher" || ctx.membership.role === "school_admin",
    schoolName: ctx.membership.schoolName,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await context();
  if ("error" in ctx) return ctx.error;
  if (!ctx.teacherProfileId && ctx.membership.role !== "school_admin")
    return NextResponse.json({ error: "Only teachers and school administrators can publish learning resources." }, { status: 403 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 180) : "";
  const description = typeof body.description === "string" ? body.description.trim().slice(0, 1500) : "";
  const content = typeof body.content === "string" ? body.content.trim().slice(0, 30000) : "";
  const url = typeof body.url === "string" ? body.url.trim().slice(0, 2048) : "";
  const type = typeof body.type === "string" ? body.type : "note";
  const classId = typeof body.classId === "string" ? body.classId : "";
  const subjectId = typeof body.subjectId === "string" ? body.subjectId : "";
  const publish = body.publish === true;
  if (!title || !classId || !subjectId || !resourceTypes.includes(type as typeof resourceTypes[number]) || (!content && !url))
    return NextResponse.json({ error: "Complete the title, class, subject and learning content or resource link." }, { status: 400 });
  if (url && !/^https:\/\//i.test(url))
    return NextResponse.json({ error: "Resource links must use HTTPS." }, { status: 400 });
  const db = getDb(), schoolId = ctx.membership.schoolId;
  const allocationFilters = [
    eq(classSubjects.schoolId, schoolId), eq(classSubjects.classId, classId), eq(classSubjects.subjectId, subjectId),
  ];
  if (ctx.teacherProfileId) allocationFilters.push(eq(classSubjects.teacherProfileId, ctx.teacherProfileId));
  const [allocation] = await db.select({ classId: classes.id }).from(classSubjects)
    .innerJoin(classes, eq(classSubjects.classId, classes.id))
    .where(and(...allocationFilters)).limit(1);
  if (!allocation) return NextResponse.json({ error: "You can only add resources to classes and subjects assigned to your account." }, { status: 403 });
  const [created] = await db.insert(learningResources).values({
    schoolId, classId, subjectId, teacherProfileId: ctx.teacherProfileId ?? (typeof body.teacherProfileId === "string" ? body.teacherProfileId : ""),
    title, description: description || null, resourceType: type, content: content || null,
    resourceUrl: url || null, publicationStatus: publish ? "published" : "draft",
    createdBy: ctx.userId, publishedAt: publish ? new Date() : null,
  }).returning({ id: learningResources.id });
  return NextResponse.json({ success: true, id: created.id, status: publish ? "published" : "draft" }, { status: 201 });
}
