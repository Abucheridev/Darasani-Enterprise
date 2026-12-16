import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships, schools, students, studentEnrollments, schoolGradeLevels, classes, studentAttendance } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";
import WorkspaceNavigation from "@/components/workspace-navigation";
import AssessmentProgress from "@/components/assessment-progress";
import TimetableManager from "@/components/timetable-manager";
import CommunicationsCenter from "@/components/communications-center";
import CompetencyPortfolio from "@/components/competency-portfolio";
import LearningAssistant from "@/components/learning-assistant";
import AcademicReports from "@/components/academic-reports";
import LearningResourceLibrary from "@/components/learning-resource-library";

export const dynamic = "force-dynamic";
type StudentView = "overview" | "schedule" | "learning" | "resources" | "portfolio" | "notifications" | "assistant" | "reports";

export default async function StudentWorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const params = await searchParams;
  const requestedView = params.view ?? "overview";
  const validViews: StudentView[] = ["overview", "schedule", "learning", "resources", "portfolio", "notifications", "assistant", "reports"];
  const view: StudentView = validViews.includes(requestedView as StudentView) ? requestedView as StudentView : "overview";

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

  const attendanceRows = learner ? await db.select({ status: studentAttendance.status, date: studentAttendance.attendanceDate })
    .from(studentAttendance).where(and(eq(studentAttendance.schoolId, membership.schoolId), eq(studentAttendance.studentId, learner.id)))
    .orderBy(desc(studentAttendance.attendanceDate)).limit(30) : [];
  const attendanceCounts = attendanceRows.reduce((counts, row) => {
    counts[row.status] = (counts[row.status] || 0) + 1;
    return counts;
  }, {} as Record<string, number>);

  const learnerName = learner?.name || session.user.name;
  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <WorkspaceNavigation role="student" currentView={view} />
        <a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <div className="workspace-user"><span>{learnerName}</span><SignOutButton /></div>
      </header>
      <section className="workspace-content">
        {view === "overview" ? (
          <>
            <div className="eyebrow">Student workspace</div>
            <h1>Welcome, {learnerName}</h1>
            <p className="auth-muted">{membership.schoolName}</p>
            <div className="workspace-status">
              <div><span>Student username</span><strong>{learner?.username || "Not assigned"}</strong></div>
              <div><span>Admission number</span><strong>{learner?.admissionNumber || "Not available"}</strong></div>
              <div><span>Grade & class</span><strong>{learner?.grade || "Not assigned"}{learner?.className ? " · " + learner.className : ""}{learner?.stream ? " · " + learner.stream : ""}</strong></div>
            </div>
            <div className="workspace-notice">
              <strong>Your school account is active</strong>
              <p>Keep your username handy for future sign-ins. Select a module from the Menu to view your timetable, assignments and results, or school notifications.</p>
            </div>
          </>
        ) : null}

        {view === "schedule" ? (
          <>
            <div className="eyebrow">My learning schedule</div>
            <h1>Weekly timetable</h1>
            <TimetableManager />
          </>
        ) : null}

        {view === "learning" ? (
          <>
            <div className="eyebrow">My learning</div>
            <h1>Assignments & results</h1>
            <AssessmentProgress
              schoolIds={[membership.schoolId]}
              learners={learner ? [{ id: learner.id, name: learner.name, admissionNumber: learner.admissionNumber }] : []}
              canSubmit
            />
          </>
        ) : null}

        {view === "resources" ? (
          <>
            <div className="eyebrow">Subject learning materials</div>
            <h1>Learning resources</h1>
            <LearningResourceLibrary role="student" />
          </>
        ) : null}

        {view === "portfolio" ? (
          <>
            <div className="eyebrow">My learning development</div>
            <h1>My competency portfolio</h1>
            <CompetencyPortfolio role="student" />
          </>
        ) : null}

        {view === "reports" ? (
          <>
            <div className="eyebrow">My academic performance</div>
            <h1>My academic reports</h1>
            <AcademicReports audience="student" />
          </>
        ) : null}

        {view === "assistant" ? (
          <>
            <div className="eyebrow">AI-powered learning support</div>
            <h1>Darasani AI Learning Assistant</h1>
            <LearningAssistant role="student" />
          </>
        ) : null}

        {view === "notifications" ? (
          <>
            <div className="eyebrow">School updates</div>
            <h1>Notifications</h1>
            <CommunicationsCenter schoolName={membership.schoolName} />
          </>
        ) : null}
      </section>
    </main>
  );
}
