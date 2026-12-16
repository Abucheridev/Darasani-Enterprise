import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  schoolMemberships, schools, staffProfiles, classSubjects, classes,
  schoolSubjects, schoolGradeLevels, academicYears, studentEnrollments, students,
} from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";
import WorkspaceNavigation from "@/components/workspace-navigation";
import AttendanceRegister from "@/components/attendance-register";
import AssessmentManager from "@/components/assessment-manager";
import TimetableManager from "@/components/timetable-manager";
import CommunicationsCenter from "@/components/communications-center";
import TeacherPlanning from "@/components/teacher-planning";
import CompetencyPortfolio from "@/components/competency-portfolio";
import AcademicReports from "@/components/academic-reports";
import LearningAssistant from "@/components/learning-assistant";
import LearningResourceLibrary from "@/components/learning-resource-library";

export const dynamic = "force-dynamic";

type TeacherView = "overview" | "classes" | "schedule" | "attendance" | "assessments" | "planning" | "resources" | "competencies" | "notifications" | "reports" | "assistant";

export default async function TeacherWorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const params = await searchParams;
  const requestedView = params.view ?? "overview";
  const validViews: TeacherView[] = ["overview", "classes", "schedule", "attendance", "assessments", "planning", "resources", "competencies", "notifications", "reports", "assistant"];
  const view: TeacherView = validViews.includes(requestedView as TeacherView) ? requestedView as TeacherView : "overview";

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
    classId: classes.id,
    academicYearId: classes.academicYearId,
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

  const classIds = [...new Set(allocations.map((item) => item.classId))];
  const rosterRows = classIds.length ? await db.select({
    classId: studentEnrollments.classId,
    studentId: students.id,
    fullName: students.fullName,
    admissionNumber: students.admissionNumber,
  }).from(studentEnrollments)
    .innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .where(and(
      eq(studentEnrollments.schoolId, membership.schoolId),
      inArray(studentEnrollments.classId, classIds),
      eq(studentEnrollments.status, "active"),
      eq(students.status, "active"),
    )).orderBy(asc(students.fullName)) : [];

  const classGroups = classIds.map((classId) => {
    const assigned = allocations.filter((item) => item.classId === classId);
    const first = assigned[0];
    return {
      id: classId,
      name: first.className,
      stream: first.stream,
      grade: first.grade,
      year: first.academicYear,
      subjects: [...new Set(assigned.map((item) => item.subject))],
      learners: rosterRows.filter((learner) => learner.classId === classId),
    };
  });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
  const displayName = profile?.fullName || session.user.name;

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <WorkspaceNavigation role="teacher" currentView={view} />
        <a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <div className="workspace-user"><span>{displayName}</span><SignOutButton /></div>
      </header>
      <section className="workspace-content">
        {view === "overview" ? (
          <>
            <div className="eyebrow">Teacher workspace</div>
            <h1>Welcome, {displayName}</h1>
            <p className="auth-muted">{membership.schoolName}</p>
            <div className="workspace-status">
              <div><span>Account role</span><strong>Teacher</strong></div>
              <div><span>Staff number</span><strong>{profile?.staffNumber || "Profile pending"}</strong></div>
              <div><span>Assigned classes</span><strong>{classGroups.length}</strong></div>
            </div>
            <div className="workspace-notice">
              <strong>Your teaching workspace</strong>
              <p>Choose a module from the Menu to open only that part of your workspace. Your classes, timetable, attendance, assessments and lesson planning are kept in separate views.</p>
            </div>
          </>
        ) : null}

        {view === "classes" ? (
          <>
            <div className="eyebrow">My teaching</div>
            <h1>My classes and learners</h1>
            <p className="auth-muted">Only classes and learning areas assigned to your teacher profile are shown. Learner lists are read-only.</p>
            {classGroups.length ? (
              <div className="admin-overview">
                {classGroups.map((group) => (
                  <section className="admin-stat-card" key={group.id}>
                    <strong>{group.grade} · {group.name}{group.stream ? " · " + group.stream : ""}</strong>
                    <p>{group.subjects.join(" · ")}</p>
                    <small>{group.year} · {group.learners.length} active learners</small>
                    {group.learners.length ? (
                      <details style={{ marginTop: "12px" }}>
                        <summary style={{ cursor: "pointer", fontWeight: 600 }}>View class register</summary>
                        <div style={{ overflowX: "auto", marginTop: "10px" }}>
                          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                            <thead><tr><th style={{ padding: "8px 6px" }}>Learner</th><th style={{ padding: "8px 6px" }}>Admission no.</th></tr></thead>
                            <tbody>
                              {group.learners.map((learner) => (
                                <tr key={learner.studentId}>
                                  <td style={{ padding: "8px 6px", borderTop: "1px solid var(--border, #e5e7eb)" }}>{learner.fullName}</td>
                                  <td style={{ padding: "8px 6px", borderTop: "1px solid var(--border, #e5e7eb)" }}>{learner.admissionNumber}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    ) : <p className="auth-muted">No active learners are enrolled in this class yet.</p>}
                  </section>
                ))}
              </div>
            ) : (
              <div className="workspace-notice">
                <strong>No class or subject allocations yet</strong>
                <p>Your school administrator needs to assign learning areas and classes to your teacher profile. Once assigned, they will appear here.</p>
              </div>
            )}
          </>
        ) : null}

        {view === "schedule" ? (
          <>
            <div className="eyebrow">My schedule</div>
            <h1>Weekly timetable</h1>
            {classGroups.length ? <TimetableManager /> : <div className="workspace-notice"><strong>No assigned classes</strong><p>Your timetable will appear after the school administrator assigns your classes and subjects.</p></div>}
          </>
        ) : null}

        {view === "attendance" ? (
          <>
            <div className="eyebrow">Teaching tools</div>
            <h1>Class attendance</h1>
            <p className="auth-muted">Record daily attendance only for classes assigned to you.</p>
            {classGroups.length ? <AttendanceRegister schoolName={membership.schoolName} today={today} /> : <div className="workspace-notice"><strong>No assigned classes</strong><p>Attendance registers will be available after classes are assigned to you.</p></div>}
          </>
        ) : null}

        {view === "assessments" ? (
          <>
            <div className="eyebrow">Teaching & assessment</div>
            <h1>Assignments, tests & results</h1>
            <p className="auth-muted">Create work for your allocated subjects, publish it to learners, and record marks and feedback.</p>
            {classGroups.length ? <AssessmentManager schoolName={membership.schoolName} /> : <div className="workspace-notice"><strong>No assigned classes</strong><p>Assessment tools will be available after classes and subjects are assigned to you.</p></div>}
          </>
        ) : null}

        {view === "planning" ? (
          <>
            <div className="eyebrow">Teacher preparation</div>
            <h1>Schemes of work & lesson planning</h1>
            {classGroups.length ? <TeacherPlanning /> : <div className="workspace-notice"><strong>No assigned classes</strong><p>Lesson planning will be available after your teaching allocations are set up.</p></div>}
          </>
        ) : null}

        {view === "resources" ? (
          <>
            <div className="eyebrow">Teaching & learning materials</div>
            <h1>Learning resources</h1>
            <p className="auth-muted">Create notes and share revision materials or trusted learning links with your allocated classes.</p>
            <LearningResourceLibrary role="teacher" />
          </>
        ) : null}

        {view === "competencies" ? (
          <>
            <div className="eyebrow">CBE learner development</div>
            <h1>Competency tracking & learner portfolios</h1>
            <CompetencyPortfolio role="teacher" />
          </>
        ) : null}

        {view === "reports" ? (
          <>
            <div className="eyebrow">Academic performance</div>
            <h1>My class academic reports</h1>
            <p className="auth-muted">Performance reports are limited to your assigned classes.</p>
            <AcademicReports />
          </>
        ) : null}

        {view === "assistant" ? (
          <>
            <div className="eyebrow">AI-powered teaching support</div>
            <h1>Darasani AI Learning Assistant</h1>
            <LearningAssistant role="teacher" />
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
