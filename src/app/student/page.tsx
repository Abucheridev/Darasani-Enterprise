import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, schools, students, studentEnrollments, schoolGradeLevels, classes } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";
import WorkspaceNavigation from "@/components/workspace-navigation";
import AssessmentProgress from "@/components/assessment-progress";
import TimetableManager from "@/components/timetable-manager";
import CommunicationsCenter from "@/components/communications-center";

export const dynamic = "force-dynamic";
export default async function StudentWorkspacePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const db = getDb();
  const [membership] = await db.select({ schoolId: schoolMemberships.schoolId, role: schoolMemberships.role, schoolName: schools.name })
    .from(schoolMemberships).innerJoin(schools, eq(schools.id, schoolMemberships.schoolId))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"), eq(schoolMemberships.role, "student"))).limit(1);
  if (!membership) redirect("/dashboard");
  const [learner] = await db.select({ id: students.id, name: students.fullName, username: students.username, admissionNumber: students.admissionNumber, grade: schoolGradeLevels.label, className: classes.name, stream: classes.stream })
    .from(students).leftJoin(studentEnrollments, and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.status, "active")))
    .leftJoin(schoolGradeLevels, eq(schoolGradeLevels.id, studentEnrollments.gradeLevelId))
    .leftJoin(classes, eq(classes.id, studentEnrollments.classId))
    .where(and(eq(students.userId, session.user.id), eq(students.schoolId, membership.schoolId))).limit(1);
  return <main className="workspace-page"><header className="workspace-header">
        <WorkspaceNavigation role="student" /><a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a><div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div></header><section className="workspace-content"><div className="eyebrow">Student workspace</div><h1>Welcome, {learner?.name || session.user.name}</h1><p className="auth-muted">{membership.schoolName}</p><div className="workspace-status"><div><span>Student username</span><strong>{learner?.username || "Not assigned"}</strong></div><div><span>Admission number</span><strong>{learner?.admissionNumber || "Not available"}</strong></div><div><span>Grade & class</span><strong>{learner?.grade || "Not assigned"}{learner?.className ? " · " + learner.className : ""}{learner?.stream ? " · " + learner.stream : ""}</strong></div></div><div className="workspace-notice"><strong>Your school account is active</strong><p>Your school has linked this account to your learner record. Keep your username handy for future sign-ins. Published assignments and assessment results appear below when your teachers release them.</p></div><section id="schedule" style={{ marginTop: "28px" }}><div className="eyebrow">My learning schedule</div><h2>Weekly timetable</h2><TimetableManager /></section><section id="notifications" style={{ marginTop: "28px" }}><div className="eyebrow">School updates</div><h2>Communications & notifications</h2><CommunicationsCenter schoolName={membership.schoolName} /></section><div id="learning"><AssessmentProgress schoolIds={[membership.schoolId]} learners={learner ? [{ id: learner.id, name: learner.name, admissionNumber: learner.admissionNumber }] : []} canSubmit /></div></section></main>;
}
