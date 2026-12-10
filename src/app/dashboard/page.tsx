import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, schools } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");

  const memberships = await getDb().select({
    schoolName: schools.name,
    schoolStatus: schools.status,
    role: schoolMemberships.role,
  }).from(schoolMemberships)
    .innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(eq(schoolMemberships.userId, session.user.id)).limit(1);

  if (memberships.length === 0) redirect("/onboarding");
  const membership = memberships[0];

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div>
      </header>
      <section className="workspace-content">
        <div className="eyebrow">School workspace</div>
        <h1>{membership.schoolName}</h1>
        <p className="auth-muted">Your school workspace has been created.</p>
        <div className="workspace-status">
          <div><span>Account role</span><strong>{membership.role.replace("_", " ")}</strong></div>
          <div><span>School review</span><strong>{membership.schoolStatus === "pending" ? "Pending verification" : membership.schoolStatus}</strong></div>
        </div>
        <div className="workspace-notice">
          <strong>School setup is underway</strong>
          <p>Your administrator account and school profile are connected. The next stage will add academic years, classes, staff invitations and learner enrolment.</p>
        </div>
      </section>
    </main>
  );
}
