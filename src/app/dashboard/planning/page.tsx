import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, schools } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";
import TeacherPlanning from "@/components/teacher-planning";

export const dynamic = "force-dynamic";

export default async function PlanningOverviewPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const db = getDb();
  const [membership] = await db.select({ schoolId: schoolMemberships.schoolId, schoolName: schools.name })
    .from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"),
      eq(schoolMemberships.role, "school_admin"))).limit(1);
  if (!membership) redirect("/dashboard");
  return <main className="workspace-page">
    <header className="workspace-header">
      <a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
      <div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div>
    </header>
    <section className="workspace-content">
      <a className="back-link" href="/dashboard">← Back to school workspace</a>
      <div className="eyebrow">Academic administration</div>
      <h1>Teacher planning overview</h1>
      <p className="auth-muted">{membership.schoolName} · Review schemes of work and lesson preparation across the school.</p>
      <TeacherPlanning />
    </section>
  </main>;
}
