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

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <WorkspaceNavigation role="teacher" />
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
          <div><span>Assigned classes</span><strong>{classGroups.length}</strong></div>
        </div>
        {profile && (profile.department || profile.jobTitle) ? (
          <p className="auth-muted">{[profile.jobTitle, profile.department].filter(Boolean).join(" · ")}</p>
        ) : null}
        <div className="workspace-notice" id="my-classes">
          <strong>My classes and learners</strong>
          <p>Only classes and learning areas assigned to your teacher profile by the school administrator appear here. Learner lists are read-only.</p>
        </div>
        <section id="notifications" style={{ marginTop: "28px" }}><div className="eyebrow">School updates</div><h2>Communications & notifications</h2><CommunicationsCenter schoolName={membership.schoolName} /></section>
        {classGroups.length ? (
          <div className="admin-overview">
            {classGroups.map((group) => (
              <section className="admin-module-card" key={group.id}>
                <span className="module-icon">▤</span>
                <div style={{ width: "100%" }}>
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
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="workspace-notice">
            <strong>No class or subject allocations yet</strong>
            <p>Your school administrator needs to assign learning areas and classes to your teacher profile. Once assigned, they will appear here.</p>
          </div>
        )}
        {classGroups.length > 0 ? (
          <>
            <section id="schedule" style={{ marginTop: "28px" }}><div className="eyebrow">My schedule</div><h2>Weekly timetable</h2><TimetableManager /></section>
            <section id="attendance" style={{ marginTop: "28px" }}>
              <div className="eyebrow">Teaching tools</div>
              <h2>Class attendance</h2>
              <p className="auth-muted">Record daily attendance only for classes assigned to you. School administrators retain full attendance oversight.</p>
              <AttendanceRegister schoolName={membership.schoolName} today={today} />
            </section>
            <section id="assessments" style={{ marginTop: "34px" }}>
              <div className="eyebrow">Teaching & assessment</div>
              <h2>Assignments, tests & results</h2>
              <p className="auth-muted">Create work for your allocated subjects, publish it to learners, and record marks and feedback.</p>
              <AssessmentManager schoolName={membership.schoolName} />
            </section>
            <section id="planning" style={{ marginTop: "34px" }}>
              <div className="eyebrow">Teacher preparation</div>
              <h2>Schemes of work & lesson planning</h2>
              <p className="auth-muted">Prepare term coverage, weekly learning activities, lesson outcomes and teaching reflections.</p>
              <TeacherPlanning />
            </section>
          </>
        ) : null}
      </section>
    </main>
  );
}
