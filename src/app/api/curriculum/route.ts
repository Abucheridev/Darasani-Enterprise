import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, asc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { classSubjects, classes, schoolGradeLevels, schoolMemberships, schoolSubjects, schools, staffProfiles } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

async function adminContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const [membership] = await getDb().select({ schoolId: schoolMemberships.schoolId, schoolName: schools.name, role: schoolMemberships.role })
    .from(schoolMemberships).innerJoin(schools, eq(schools.id, schoolMemberships.schoolId))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  if (membership.role !== "school_admin") return { error: NextResponse.json({ error: "Only school administrators can manage the curriculum." }, { status: 403 }) } as const;
  return { membership } as const;
}

export async function GET() {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const db = getDb(), schoolId = ctx.membership.schoolId;
  const [grades, classesList, subjects, teachers, allocations] = await Promise.all([
    db.select({ id: schoolGradeLevels.id, grade: schoolGradeLevels.grade, label: schoolGradeLevels.label })
      .from(schoolGradeLevels).where(and(eq(schoolGradeLevels.schoolId, schoolId), eq(schoolGradeLevels.enabled, true))).orderBy(asc(schoolGradeLevels.grade)),
    db.select({ id: classes.id, name: classes.name, stream: classes.stream, gradeLevelId: classes.gradeLevelId, grade: schoolGradeLevels.label, year: classes.academicYearId })
      .from(classes).innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
      .where(eq(classes.schoolId, schoolId)).orderBy(asc(schoolGradeLevels.grade), asc(classes.name)),
    db.select({ id: schoolSubjects.id, name: schoolSubjects.name, category: schoolSubjects.category, pathway: schoolSubjects.pathway, gradeLevelId: schoolSubjects.gradeLevelId, grade: schoolGradeLevels.label, gradeNumber: schoolGradeLevels.grade })
      .from(schoolSubjects).innerJoin(schoolGradeLevels, eq(schoolSubjects.gradeLevelId, schoolGradeLevels.id))
      .where(eq(schoolSubjects.schoolId, schoolId)).orderBy(asc(schoolGradeLevels.grade), asc(schoolSubjects.name)),
    db.select({ id: staffProfiles.id, name: staffProfiles.fullName, staffNumber: staffProfiles.staffNumber })
      .from(staffProfiles).where(and(eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"))).orderBy(asc(staffProfiles.fullName)),
    db.select({ id: classSubjects.id, classId: classSubjects.classId, subjectId: classSubjects.subjectId, teacherProfileId: classSubjects.teacherProfileId, className: classes.name, stream: classes.stream, grade: schoolGradeLevels.label, subjectName: schoolSubjects.name, teacherName: staffProfiles.fullName })
      .from(classSubjects).innerJoin(classes, eq(classSubjects.classId, classes.id))
      .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
      .innerJoin(schoolSubjects, eq(classSubjects.subjectId, schoolSubjects.id))
      .leftJoin(staffProfiles, eq(classSubjects.teacherProfileId, staffProfiles.id))
      .where(eq(classSubjects.schoolId, schoolId)).orderBy(asc(schoolGradeLevels.grade), asc(classes.name), asc(schoolSubjects.name)),
  ]);
  return NextResponse.json({ school: { name: ctx.membership.schoolName }, grades, classes: classesList, subjects, teachers, allocations },
    { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const db = getDb(), schoolId = ctx.membership.schoolId;

  if (body.action === "add_subject") {
    const gradeLevelId = typeof body.gradeLevelId === "string" ? body.gradeLevelId : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const category = typeof body.category === "string" ? body.category : "core";
    const pathway = typeof body.pathway === "string" ? body.pathway.trim() : "";
    if (!gradeLevelId || name.length < 2 || name.length > 120 || !["core", "optional", "elective"].includes(category) || pathway.length > 40)
      return NextResponse.json({ error: "Enter a valid grade, learning area name and category." }, { status: 400 });
    const [grade] = await db.select({ id: schoolGradeLevels.id, grade: schoolGradeLevels.grade }).from(schoolGradeLevels)
      .where(and(eq(schoolGradeLevels.id, gradeLevelId), eq(schoolGradeLevels.schoolId, schoolId), eq(schoolGradeLevels.enabled, true))).limit(1);
    if (!grade) return NextResponse.json({ error: "Choose a grade offered by this school." }, { status: 400 });
    const allowedPathways = ["STEM", "Social Sciences", "Arts & Sports Science"];
    if (pathway && (grade.grade < 10 || !allowedPathways.includes(pathway)))
      return NextResponse.json({ error: "Choose a valid Senior School pathway for Grades 10–12." }, { status: 400 });
    try {
      const [subject] = await db.insert(schoolSubjects).values({ schoolId, gradeLevelId, name, category, pathway: pathway || null }).returning();
      return NextResponse.json({ success: true, subject }, { status: 201 });
    } catch (error) {
      console.error("[curriculum] Subject creation failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
      return NextResponse.json({ error: "This learning area may already exist for the selected grade." }, { status: 409 });
    }
  }

  if (body.action === "assign_subject") {
    const classId = typeof body.classId === "string" ? body.classId : "";
    const subjectId = typeof body.subjectId === "string" ? body.subjectId : "";
    const teacherProfileId = typeof body.teacherProfileId === "string" && body.teacherProfileId ? body.teacherProfileId : null;
    if (!classId || !subjectId) return NextResponse.json({ error: "Choose a class and learning area." }, { status: 400 });
    const [classRow] = await db.select({ id: classes.id, gradeLevelId: classes.gradeLevelId }).from(classes)
      .where(and(eq(classes.id, classId), eq(classes.schoolId, schoolId))).limit(1);
    const [subject] = await db.select({ id: schoolSubjects.id, gradeLevelId: schoolSubjects.gradeLevelId }).from(schoolSubjects)
      .where(and(eq(schoolSubjects.id, subjectId), eq(schoolSubjects.schoolId, schoolId))).limit(1);
    if (!classRow || !subject || classRow.gradeLevelId !== subject.gradeLevelId)
      return NextResponse.json({ error: "The selected learning area must belong to the class grade." }, { status: 400 });
    if (teacherProfileId) {
      const [teacher] = await db.select({ id: staffProfiles.id }).from(staffProfiles)
        .where(and(eq(staffProfiles.id, teacherProfileId), eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"))).limit(1);
      if (!teacher) return NextResponse.json({ error: "Choose an active teaching staff member from this school." }, { status: 400 });
    }
    try {
      const [allocation] = await db.insert(classSubjects).values({ schoolId, classId, subjectId, teacherProfileId })
        .onConflictDoUpdate({ target: [classSubjects.classId, classSubjects.subjectId], set: { teacherProfileId } }).returning();
      return NextResponse.json({ success: true, allocation }, { status: 201 });
    } catch (error) {
      console.error("[curriculum] Class subject allocation failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
      return NextResponse.json({ error: "The learning area could not be assigned. Please try again." }, { status: 500 });
    }
  }
  return NextResponse.json({ error: "Unknown curriculum action." }, { status: 400 });
}
