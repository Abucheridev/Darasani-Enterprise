import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, schools } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";
import WorkspaceNavigation from "@/components/workspace-navigation";
import TimetableManager from "@/components/timetable-manager";

export const dynamic = "force-dynamic";
export default async function TimetablePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const [membership] = await getDb().select({ schoolName: schools.name, role: schoolMemberships.role })
    .from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) redirect("/onboarding");
  if (membership.role !== "school_admin") redirect("/dashboard");
  return <main className="workspace-page"><header className="workspace-header">
        <WorkspaceNavigation role="school_admin" /><a className="auth-brand" href="/dashboard"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a><div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div></header><section className="workspace-content"><a className="back-link" href="/dashboard">← School dashboard</a><div className="eyebrow">Academic operations</div><h1>Timetable & lesson scheduling</h1><p className="auth-muted">{membership.schoolName} · Create a weekly timetable using your existing class, subject and teacher allocations.</p><TimetableManager /></section></main>;
}
