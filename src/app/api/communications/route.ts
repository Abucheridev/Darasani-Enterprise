import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { sendSchoolPush } from "@/lib/push";
import {
  academicYears, classes, classSubjects, guardians, schoolAnnouncements, schoolMemberships,
  schoolNotifications, schoolGradeLevels, staffProfiles, studentEnrollments, studentGuardians, students,
} from "@/lib/db/schema";

export const dynamic = "force-dynamic";
const roles = ["school_admin", "teacher", "student", "parent"] as const;
type Audience = "all" | "role" | "class";

async function getContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const db = getDb();
  const [membership] = await db.select({
    schoolId: schoolMemberships.schoolId, role: schoolMemberships.role,
  }).from(schoolMemberships).where(and(
    eq(schoolMemberships.userId, session.user.id),
    eq(schoolMemberships.status, "active"),
  )).limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  return { userId: session.user.id, membership } as const;
}

export async function GET() {
  const ctx = await getContext();
  if ("error" in ctx) return ctx.error;
  const db = getDb(), schoolId = ctx.membership.schoolId;
  if (ctx.membership.role === "school_admin") {
    const [announcements, classesList] = await Promise.all([
      db.select({
        id: schoolAnnouncements.id, title: schoolAnnouncements.title, body: schoolAnnouncements.body,
        audience: schoolAnnouncements.audience, targetRole: schoolAnnouncements.targetRole,
        targetClassId: schoolAnnouncements.targetClassId, publishedAt: schoolAnnouncements.publishedAt,
      }).from(schoolAnnouncements).where(eq(schoolAnnouncements.schoolId, schoolId))
        .orderBy(desc(schoolAnnouncements.publishedAt)).limit(100),
      db.select({
        id: classes.id, name: classes.name, stream: classes.stream, grade: schoolGradeLevels.label,
        year: academicYears.name,
      }).from(classes).innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
        .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
        .where(eq(classes.schoolId, schoolId)).orderBy(asc(schoolGradeLevels.grade), asc(classes.name)),
    ]);
    const receipts = announcements.length ? await db.select({
      announcementId: schoolNotifications.announcementId, readAt: schoolNotifications.readAt,
    }).from(schoolNotifications).where(and(
      eq(schoolNotifications.schoolId, schoolId),
      inArray(schoolNotifications.announcementId, announcements.map(item => item.id)),
    )) : [];
    const stats = new Map<string, { recipients: number; read: number }>();
    for (const receipt of receipts) {
      if (!receipt.announcementId) continue;
      const current = stats.get(receipt.announcementId) ?? { recipients: 0, read: 0 };
      current.recipients += 1;
      if (receipt.readAt) current.read += 1;
      stats.set(receipt.announcementId, current);
    }
    return NextResponse.json({
      announcements: announcements.map(item => ({ ...item, ...(stats.get(item.id) ?? { recipients: 0, read: 0 }) })),
      classes: classesList,
    }, { headers: { "Cache-Control": "no-store" } });
  }
  const notifications = await db.select({
    id: schoolNotifications.id, title: schoolNotifications.title, body: schoolNotifications.body,
    category: schoolNotifications.category, link: schoolNotifications.link,
    readAt: schoolNotifications.readAt, createdAt: schoolNotifications.createdAt,
  }).from(schoolNotifications).where(and(
    eq(schoolNotifications.schoolId, schoolId),
    eq(schoolNotifications.userId, ctx.userId),
  )).orderBy(desc(schoolNotifications.createdAt)).limit(100);
  return NextResponse.json({ notifications }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await getContext();
  if ("error" in ctx) return ctx.error;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const db = getDb(), schoolId = ctx.membership.schoolId;
  if (body.action === "read") {
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return NextResponse.json({ error: "Choose a notification." }, { status: 400 });
    await db.update(schoolNotifications).set({ readAt: new Date() }).where(and(
      eq(schoolNotifications.id, id), eq(schoolNotifications.schoolId, schoolId),
      eq(schoolNotifications.userId, ctx.userId),
    ));
    return NextResponse.json({ success: true });
  }
  if (ctx.membership.role !== "school_admin")
    return NextResponse.json({ error: "Only school administrators can publish school announcements." }, { status: 403 });

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const message = typeof body.body === "string" ? body.body.trim() : "";
  const audience = body.audience as Audience;
  const targetRole = typeof body.targetRole === "string" ? body.targetRole : "";
  const targetClassId = typeof body.targetClassId === "string" ? body.targetClassId : "";
  if (!title || title.length > 180 || !message || message.length > 8000 ||
    !["all", "role", "class"].includes(audience))
    return NextResponse.json({ error: "Enter a title and message, and choose a valid audience." }, { status: 400 });
  if (audience === "role" && !roles.includes(targetRole as typeof roles[number]))
    return NextResponse.json({ error: "Choose a valid school role." }, { status: 400 });
  if (audience === "class" && !targetClassId)
    return NextResponse.json({ error: "Choose a class for this announcement." }, { status: 400 });

  let userIds: string[] = [];
  if (audience === "all" || audience === "role") {
    const conditions = [
      eq(schoolMemberships.schoolId, schoolId),
      eq(schoolMemberships.status, "active"),
    ];
    if (audience === "role") conditions.push(eq(schoolMemberships.role, targetRole as typeof roles[number]));
    const rows = await db.select({ userId: schoolMemberships.userId }).from(schoolMemberships).where(and(...conditions));
    userIds = rows.map(row => row.userId);
  } else {
    const [schoolClass] = await db.select({ id: classes.id }).from(classes).where(and(
      eq(classes.id, targetClassId), eq(classes.schoolId, schoolId),
    )).limit(1);
    if (!schoolClass) return NextResponse.json({ error: "The selected class does not belong to this school." }, { status: 400 });
    const enrolled = await db.select({ studentId: students.id, userId: students.userId })
      .from(studentEnrollments).innerJoin(students, eq(studentEnrollments.studentId, students.id))
      .where(and(eq(studentEnrollments.schoolId, schoolId), eq(studentEnrollments.classId, targetClassId),
        eq(studentEnrollments.status, "active"), eq(students.status, "active")));
    const studentIds = enrolled.map(row => row.studentId);
    userIds.push(...enrolled.map(row => row.userId).filter((id): id is string => Boolean(id)));
    if (studentIds.length) {
      const parentRows = await db.select({ userId: guardians.userId }).from(studentGuardians)
        .innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
        .where(and(eq(studentGuardians.schoolId, schoolId), inArray(studentGuardians.studentId, studentIds)));
      userIds.push(...parentRows.map(row => row.userId).filter((id): id is string => Boolean(id)));
    }
    const teacherRows = await db.select({ userId: staffProfiles.userId }).from(classSubjects)
      .innerJoin(staffProfiles, eq(classSubjects.teacherProfileId, staffProfiles.id))
      .where(and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.classId, targetClassId),
        eq(staffProfiles.status, "active")));
    userIds.push(...teacherRows.map(row => row.userId).filter((id): id is string => Boolean(id)));
    const uniqueIds = [...new Set(userIds)];
    if (uniqueIds.length) {
      const activeRows = await db.select({ userId: schoolMemberships.userId }).from(schoolMemberships).where(and(
        eq(schoolMemberships.schoolId, schoolId), eq(schoolMemberships.status, "active"),
        inArray(schoolMemberships.userId, uniqueIds),
      ));
      userIds = activeRows.map(row => row.userId);
    }
  }
  userIds = [...new Set(userIds)];
  if (!userIds.length) return NextResponse.json({ error: "There are no active accounts in the selected audience yet." }, { status: 400 });

  try {
    const result = await db.transaction(async tx => {
      const [announcement] = await tx.insert(schoolAnnouncements).values({
        schoolId, title, body: message, audience,
        targetRole: audience === "role" ? targetRole : null,
        targetClassId: audience === "class" ? targetClassId : null,
        createdBy: ctx.userId,
      }).returning({ id: schoolAnnouncements.id });
      await tx.insert(schoolNotifications).values(userIds.map(userId => ({
        schoolId, userId, announcementId: announcement.id, category: "announcement",
        title, body: message, link: null,
      })));
      return announcement;
    });
    await sendSchoolPush(schoolId, userIds, "announcement", {
      title,
      body: message.length > 160 ? message.slice(0, 157) + "..." : message,
      url: "/dashboard/communications",
      tag: "darasani-announcement-" + result.id,
    });
    return NextResponse.json({ success: true, announcementId: result.id, recipients: userIds.length }, { status: 201 });
  } catch (error) {
    console.error("[communications] Publish failed", {
      message: error instanceof Error ? error.message.slice(0, 180) : "Unknown error",
    });
    return NextResponse.json({ error: "The announcement could not be published. Please try again." }, { status: 500 });
  }
}
