import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, desc, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { academicYears, classes, schoolGradeLevels, schoolMemberships, schools, terms } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

async function getAdminContext() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) } as const;
  const [membership] = await getDb().select({
    schoolId: schoolMemberships.schoolId, schoolName: schools.name,
    schoolStatus: schools.status, role: schoolMemberships.role,
  }).from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) return { error: NextResponse.json({ error: "No active school workspace was found." }, { status: 403 }) } as const;
  if (membership.role !== "school_admin") return { error: NextResponse.json({ error: "Only school administrators can manage academic setup." }, { status: 403 }) } as const;
  return { membership } as const;
}
function validDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export async function GET() {
  const context = await getAdminContext();
  if ("error" in context) return context.error;
  const schoolId = context.membership.schoolId;
  const db = getDb();
  const [years, grades, classRows] = await Promise.all([
    db.select().from(academicYears).where(eq(academicYears.schoolId, schoolId)).orderBy(desc(academicYears.startDate)),
    db.select().from(schoolGradeLevels).where(eq(schoolGradeLevels.schoolId, schoolId)).orderBy(schoolGradeLevels.grade),
    db.select({ id: classes.id, name: classes.name, stream: classes.stream, grade: schoolGradeLevels.label,
      academicYearName: academicYears.name, academicYearId: classes.academicYearId })
      .from(classes).innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
      .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
      .where(eq(classes.schoolId, schoolId)).orderBy(desc(academicYears.startDate), schoolGradeLevels.grade, classes.name),
  ]);
  const yearIds = years.map((year) => year.id);
  const termRows = yearIds.length ? await db.select().from(terms).where(inArray(terms.academicYearId, yearIds)) : [];
  return NextResponse.json({
    school: { name: context.membership.schoolName, status: context.membership.schoolStatus },
    years: years.map((year) => ({ ...year, terms: termRows.filter((term) => term.academicYearId === year.id).sort((a,b) => a.sequence-b.sequence) })),
    grades, classes: classRows,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const context = await getAdminContext();
  if ("error" in context) return context.error;
  let input: Record<string, unknown>;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const db = getDb();

  if (input.action === "create_year") {
    const name = typeof input.name === "string" ? input.name.trim() : "";
    const startDate = input.startDate;
    const endDate = input.endDate;
    if (name.length < 4 || name.length > 40 || !validDate(startDate) || !validDate(endDate) || startDate >= endDate)
      return NextResponse.json({ error: "Enter a valid academic year name and date range." }, { status: 400 });
    const rawTerms = Array.isArray(input.terms) ? input.terms : [];
    if (rawTerms.length !== 3 || rawTerms.some((item) => !item || typeof item !== "object"))
      return NextResponse.json({ error: "Provide dates for all three terms." }, { status: 400 });
    const parsedTerms: { name: string; sequence: number; startDate: string; endDate: string }[] = [];
    for (let i = 0; i < rawTerms.length; i++) {
      const term = rawTerms[i] as Record<string, unknown>;
      if (!validDate(term.startDate) || !validDate(term.endDate) || term.startDate >= term.endDate ||
          term.startDate < startDate || term.endDate > endDate)
        return NextResponse.json({ error: "Each term must have valid dates within the academic year." }, { status: 400 });
      parsedTerms.push({ name: "Term " + (i + 1), sequence: i + 1, startDate: term.startDate, endDate: term.endDate });
    }
    for (let i = 1; i < parsedTerms.length; i++) {
      if (parsedTerms[i].startDate <= parsedTerms[i - 1].endDate)
        return NextResponse.json({ error: "Term dates must be chronological and must not overlap." }, { status: 400 });
    }
    try {
      const created = await db.transaction(async (tx) => {
        if (input.isCurrent === true) await tx.update(academicYears).set({ isCurrent: false })
          .where(and(eq(academicYears.schoolId, context.membership.schoolId), eq(academicYears.isCurrent, true)));
        const [year] = await tx.insert(academicYears).values({
          schoolId: context.membership.schoolId, name, startDate, endDate, isCurrent: input.isCurrent === true,
        }).returning();
        await tx.insert(terms).values(parsedTerms.map((term) => ({ academicYearId: year.id, ...term })));
        return year;
      });
      return NextResponse.json({ success: true, year: created }, { status: 201 });
    } catch (error) {
      console.error("[academics] Academic year creation failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
      return NextResponse.json({ error: "Could not create the academic year. Check that its name is not already in use." }, { status: 409 });
    }
  }

  if (input.action === "create_class") {
    const academicYearId = typeof input.academicYearId === "string" ? input.academicYearId : "";
    const gradeLevelId = typeof input.gradeLevelId === "string" ? input.gradeLevelId : "";
    const name = typeof input.name === "string" ? input.name.trim() : "";
    const stream = typeof input.stream === "string" ? input.stream.trim() : "";
    if (!academicYearId || !gradeLevelId || name.length < 1 || name.length > 80 || stream.length > 40)
      return NextResponse.json({ error: "Complete the class details and try again." }, { status: 400 });
    const [year] = await db.select({ id: academicYears.id }).from(academicYears)
      .where(and(eq(academicYears.id, academicYearId), eq(academicYears.schoolId, context.membership.schoolId))).limit(1);
    const [grade] = await db.select({ id: schoolGradeLevels.id }).from(schoolGradeLevels)
      .where(and(eq(schoolGradeLevels.id, gradeLevelId), eq(schoolGradeLevels.schoolId, context.membership.schoolId), eq(schoolGradeLevels.enabled, true))).limit(1);
    if (!year || !grade) return NextResponse.json({ error: "Choose a valid academic year and grade offered by this school." }, { status: 400 });
    try {
      const [created] = await db.insert(classes).values({
        schoolId: context.membership.schoolId, academicYearId, gradeLevelId, name, stream: stream || null,
      }).returning();
      return NextResponse.json({ success: true, class: created }, { status: 201 });
    } catch (error) {
      console.error("[academics] Class creation failed", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
      return NextResponse.json({ error: "Could not create this class. It may already exist." }, { status: 409 });
    }
  }
  return NextResponse.json({ error: "Unknown academic setup action." }, { status: 400 });
}
