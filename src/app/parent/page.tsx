import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { academicYears, classes, guardians, schoolMemberships, schools, studentEnrollments, studentGuardians, students, schoolGradeLevels } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";

export const dynamic = "force-dynamic";

export default async function ParentHome() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const db = getDb();
  const memberships = await db.select({ schoolId: schoolMemberships.schoolId, schoolName: schools.name })
    .from(schoolMemberships).innerJoin(schools, eq(schools.id, schoolMemberships.schoolId))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.role, "parent"), eq(schoolMemberships.status, "active")));
  if (!memberships.length) redirect("/dashboard");
  const schoolIds = memberships.map(x => x.schoolId);
  const guardianRows = await db.select({ guardianId: guardians.id, schoolId: guardians.schoolId })
    .from(guardians).where(eq(guardians.userId, session.user.id));
  const linked = guardianRows.filter(g => schoolIds.includes(g.schoolId));
  const childRows = linked.length ? await db.select({
    id: students.id, name: students.fullName, admission: students.admissionNumber,
    grade: schoolGradeLevels.label, className: classes.name, year: academicYears.name,
  }).from(studentGuardians).innerJoin(students, eq(students.id, studentGuardians.studentId))
    .leftJoin(studentEnrollments, and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.status, "active")))
    .leftJoin(schoolGradeLevels, eq(schoolGradeLevels.id, studentEnrollments.gradeLevelId))
    .leftJoin(classes, eq(classes.id, studentEnrollments.classId))
    .leftJoin(academicYears, eq(academicYears.id, studentEnrollments.academicYearId))
    .where(and(eq(studentGuardians.guardianId, linked[0].guardianId), eq(studentGuardians.schoolId, linked[0].schoolId))) : [];
  return <main className="workspace-page"><header className="workspace-header"><a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a><div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div></header><section className="workspace-content"><div className="eyebrow">Parent workspace</div><h1>Welcome, {session.user.name}</h1><p className="auth-muted">Your linked learner records.</p>{memberships.map(s => <h2 key={s.schoolId}>{s.schoolName}</h2>)}{childRows.length ? childRows.map(child => <article className="admin-stat-card" key={child.id} style={{ marginBottom: 12 }}><strong>{child.name}</strong><p>{child.admission} · {child.grade ?? "Grade pending"} · {child.className ?? "Class pending"} · {child.year ?? "Year pending"}</p><small>Attendance and academic reporting will appear here as those modules are released.</small></article>) : <div className="workspace-notice"><strong>No learner records linked yet</strong><p>Contact your school administrator to link your parent account to a learner.</p></div>}</section></main>;
}
