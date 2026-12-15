import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { academicYears, classes, schoolGradeLevels, schoolMemberships, schools } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";
import WorkspaceNavigation from "@/components/workspace-navigation";
import AcademicSetup from "@/components/academic-setup";

export const dynamic = "force-dynamic";

export default async function AcademicsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const [membership] = await getDb().select({
    schoolId: schoolMemberships.schoolId, schoolName: schools.name,
    role: schoolMemberships.role,
  }).from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) redirect("/onboarding");
  if (membership.role !== "school_admin") redirect("/dashboard");
  const db = getDb();
  const [years, grades, classRows] = await Promise.all([
    db.select().from(academicYears).where(eq(academicYears.schoolId, membership.schoolId)).orderBy(desc(academicYears.startDate)),
    db.select().from(schoolGradeLevels).where(eq(schoolGradeLevels.schoolId, membership.schoolId)).orderBy(schoolGradeLevels.grade),
    db.select({ id: classes.id, name: classes.name, stream: classes.stream, grade: schoolGradeLevels.label, year: academicYears.name })
      .from(classes).innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
      .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
      .where(eq(classes.schoolId, membership.schoolId)).orderBy(desc(academicYears.startDate), schoolGradeLevels.grade, classes.name),
  ]);
  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <WorkspaceNavigation role="school_admin" />
        <a className="auth-brand" href="/dashboard"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div>
      </header>
      <section className="workspace-content">
        <a className="back-link" href="/dashboard">← School dashboard</a>
        <div className="eyebrow">Academic administration</div>
        <h1>Academic years & classes</h1>
        <p className="auth-muted">Set your school's academic calendar, terms, grades, classes and streams.</p>
        <AcademicSetup schoolName={membership.schoolName}
          initialYears={years.map((year) => ({ id: year.id, name: year.name, startDate: year.startDate, endDate: year.endDate, isCurrent: year.isCurrent }))}
          initialGrades={grades.map((grade) => ({ id: grade.id, label: grade.label, grade: grade.grade }))}
          initialClasses={classRows} />
      </section>
    </main>
  );
}
