import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, schools } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";
import WorkspaceNavigation from "@/components/workspace-navigation";
import CompetencyPortfolio from "@/components/competency-portfolio";

export const dynamic = "force-dynamic";

export default async function CompetenciesPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const [membership] = await getDb().select({ schoolName: schools.name, role: schoolMemberships.role })
    .from(schoolMemberships).innerJoin(schools, eq(schools.id, schoolMemberships.schoolId))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) redirect("/onboarding");
  if (membership.role !== "school_admin") redirect("/dashboard");
  return <main className="workspace-page">
    <header className="workspace-header">
      <WorkspaceNavigation role="school_admin" />
      <a className="auth-brand" href="/dashboard"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
      <div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div>
    </header>
    <section className="workspace-content">
      <a className="back-link" href="/dashboard">← School dashboard</a>
      <div className="eyebrow">CBE teaching &amp; learning</div>
      <h1>Competency tracking &amp; learner portfolios</h1>
      <p className="auth-muted">{membership.schoolName} · Review evidence published by teachers across the school.</p>
      <CompetencyPortfolio role="school_admin" />
    </section>
  </main>;
}
