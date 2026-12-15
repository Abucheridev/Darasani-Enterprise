import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, schools, academicYears, classes } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");

  const db = getDb();
  const memberships = await db.select({
    schoolId: schools.id,
    schoolName: schools.name,
    schoolStatus: schools.status,
    role: schoolMemberships.role,
  }).from(schoolMemberships)
    .innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(
      eq(schoolMemberships.userId, session.user.id),
      eq(schoolMemberships.status, "active"),
    )).limit(1);

  if (memberships.length === 0) redirect("/onboarding");

  const membership = memberships[0];

  // Route each authenticated school role to its own workspace.
  if (membership.role === "parent") redirect("/parent");
  if (membership.role === "student") redirect("/student");
  if (membership.role === "teacher") redirect("/teacher");
  if (membership.role !== "school_admin") redirect("/onboarding");

  const [yearRows, classRows] = await Promise.all([
    db.select({ id: academicYears.id, name: academicYears.name, isCurrent: academicYears.isCurrent })
      .from(academicYears).where(eq(academicYears.schoolId, membership.schoolId)),
    db.select({ id: classes.id }).from(classes).where(eq(classes.schoolId, membership.schoolId)),
  ]);
  const currentYear = yearRows.find((year) => year.isCurrent);

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div>
      </header>
      <section className="workspace-content">
        <div className="eyebrow">School workspace</div>
        <h1>{membership.schoolName}</h1>
        <p className="auth-muted">Your school administration workspace.</p>
        <div className="workspace-status">
          <div><span>Account role</span><strong>School admin</strong></div>
          <div><span>School review</span><strong>{membership.schoolStatus === "pending" ? "Pending verification" : membership.schoolStatus}</strong></div>
        </div>
        <div className="admin-overview">
          <a className="admin-module-card" href="/dashboard/academics"><span className="module-icon">01</span><div><strong>Academic administration</strong><p>Academic years, terms, grades, classes and streams.</p></div><span className="module-arrow">→</span></a>
          <a className="admin-module-card" href="/dashboard/people"><span className="module-icon">02</span><div><strong>People management</strong><p>Register learners, manage guardians and maintain teacher and staff records.</p></div><span className="module-arrow">→</span></a>
          <a className="admin-module-card" href="/dashboard/attendance"><span className="module-icon">03</span><div><strong>Attendance management</strong><p>Take daily class registers and monitor learner attendance.</p></div><span className="module-arrow">→</span></a>
          <a className="admin-module-card" href="/dashboard/curriculum"><span className="module-icon">04</span><div><strong>Curriculum &amp; subjects</strong><p>Configure grade learning areas and assign subjects to classes and teachers.</p></div><span className="module-arrow">→</span></a>
          <a className="admin-module-card" href="/dashboard/timetable"><span className="module-icon">06</span><div><strong>Timetable & lessons</strong><p>Build weekly class schedules and check teacher, class and room conflicts.</p></div><span className="module-arrow">→</span></a>
          <a className="admin-module-card" href="/dashboard/assessments"><span className="module-icon">05</span><div><strong>Assessments &amp; results</strong><p>Oversee assignments, tests, examinations and learner marks across the school.</p></div><span className="module-arrow">→</span></a>
          <a className="admin-module-card" href="/dashboard/planning"><span className="module-icon">09</span><div><strong>Teacher planning</strong><p>Review schemes of work, weekly coverage and lesson preparation.</p></div><span className="module-arrow">→</span></a>
          <a className="admin-module-card" href="/dashboard/communications"><span className="module-icon">07</span><div><strong>Communications &amp; notifications</strong><p>Publish school announcements and track which recipients have read them.</p></div><span className="module-arrow">→</span></a>
          <a className="admin-module-card" href="/dashboard/bulk-messaging"><span className="module-icon">08</span><div><strong>Bulk messaging</strong><p>Prepare targeted SMS campaigns and review recipient lists and campaign history.</p></div><span className="module-arrow">→</span></a>
          <div className="admin-stat-card"><span>Current academic year</span><strong>{currentYear?.name ?? "Not set up"}</strong><small>{yearRows.length} academic years configured</small></div>
          <div className="admin-stat-card"><span>Classes created</span><strong>{classRows.length}</strong><small>Across all academic years</small></div>
        </div>
        <div className="workspace-notice">
          <strong>{currentYear ? "Academic setup is in progress" : "Start with your academic calendar"}</strong>
          <p>{currentYear ? "Your current academic year is configured. Continue by creating classes and streams, then invite teachers and enrol learners." : "Create the academic year and terms first. You can then add classes and streams for the grades your school offers."}</p>
          <a className="inline-action" href="/dashboard/academics">Open academic administration →</a>
        </div>
      </section>
    </main>
  );
}
