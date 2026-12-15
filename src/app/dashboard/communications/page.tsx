import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, schools } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";
import WorkspaceNavigation from "@/components/workspace-navigation";
import CommunicationsCenter from "@/components/communications-center";

export const dynamic = "force-dynamic";

export default async function CommunicationsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const [membership] = await getDb().select({
    schoolId: schoolMemberships.schoolId, schoolName: schools.name, role: schoolMemberships.role,
  }).from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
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
      <div className="eyebrow">School communications</div>
      <h1>Communications & notifications</h1>
      <p className="auth-muted">Publish notices to the whole school, a selected role or a class. Recipients receive them in their Darasani notification centre.</p>
      <CommunicationsCenter schoolName={membership.schoolName} admin />
    </section>
  </main>;
}
