import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  schoolMemberships, schools, staffProfiles, classSubjects, classes,
  schoolSubjects, schoolGradeLevels, academicYears,
} from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";

export const dynamic = "force-dynamic";

export default async function TeacherWorkspacePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");

  const db = getDb();
  const [membership] = await db.select({
    schoolId: schoolMemberships.schoolId,
    schoolName: schools.name,
  }).from(schoolMemberships)
    .innerJoin(schools, eq(schools.id, schoolMemberships.schoolId))
    .where(and(
      eq(schoolMemberships.userId, session.user.id),
      eq(schoolMemberships.status, "active"),
      eq(schoolMemberships.role, "teacher"),
    )).limit(1);

  if (!membership) redirect("/dashboard");

  const [profile] = await db.select({
    id: staffProfiles.id,
    fullName: staffProfiles.fullName,
    staffNumber: staffProfiles.staffNumber,
    department: staffProfiles.department,
    jobTitle: staffProfiles.jobTitle,
  }).from(staffProfiles)
    .where(and(
      eq(staffProfiles.userId, session.user.id),
      eq(staffProfiles.schoolId, membership.schoolId),
      eq(staffProfiles.category, "teaching"),
      eq(staffProfiles.status, "active"),
    )).limit(1);

  const allocations = profile ? await db.select({
    id: classSubjects.id,
    className: classes.name,
    stream: classes.stream,
    grade: schoolGradeLevels.label,
    subject: schoolSubjects.name,
    academicYear: academicYears.name,
  }).from(classSubjects)
    .innerJoin(classes, eq(classSubjects.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(schoolSubjects, eq(classSubjects.subjectId, schoolSubjects.id))
    .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
    .where(and(
      eq(classSubjects.schoolId, membership.schoolId),
      eq(classSubjects.teacherProfileId, profile.id),
    )) : [];

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div>
      </header>
      <section className="workspace-content">
        <div className="eyebrow">Teacher workspace</div>
        <h1>Welcome, {profile?.fullName || session.user.name}</h1>
        <p className="auth-muted">{membership.schoolName}</p>
        <div className="workspace-status">
          <div><span>Account role</span><strong>Teacher</strong></div>
          <div><span>Staff number</span><strong>{profile?.staffNumber || "Profile pending"}</strong></div>
        </div>
        {profile && (profile.department || profile.jobTitle) ? (
          <p className="auth-muted">{[profile.jobTitle, profile.department].filter(Boolean).join(" · ")}</p>
        ) : null}
        <div className="workspace-notice">
          <strong>Your assigned classes and learning areas</strong>
          <p>These are the class and subject allocations currently linked to your staff profile by the school administrator.</p>
        </div>
        {allocations.length ? (
          <div className="admin-overview">
            {allocations.map((item) => (
              <div className="admin-module-card" key={item.id}>
                <span className="module-icon">↗</span>
                <div>
                  <strong>{item.subject}</strong>
                  <p>{item.grade} · {item.className}{item.stream ? " · " + item.stream : ""}</p>
                  <small>{item.academicYear}</small>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="workspace-notice">
            <strong>No class or subject allocations yet</strong>
            <p>Your school administrator needs to assign learning areas and classes to your teacher profile. Once assigned, they will appear here.</p>
          </div>
        )}
        <div className="workspace-notice" style={{ marginTop: 24 }}>
          <strong>Class lists and learner records</strong>
          <p>Open your assigned classes to view enrolled learners and their admission numbers.</p>
          <a className="inline-action" href="/teacher/classes">Open my classes →</a>
        </div>
      </section>
    </main>
  );
}
