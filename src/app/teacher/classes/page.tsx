import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  academicYears, classes, classSubjects, schoolGradeLevels,
  schoolMemberships, schoolSubjects, schools, staffProfiles,
  studentEnrollments, students,
} from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";

export const dynamic = "force-dynamic";

export default async function TeacherClassesPage() {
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

  const [profile] = await db.select({ id: staffProfiles.id, fullName: staffProfiles.fullName })
    .from(staffProfiles)
    .where(and(
      eq(staffProfiles.userId, session.user.id),
      eq(staffProfiles.schoolId, membership.schoolId),
      eq(staffProfiles.category, "teaching"),
      eq(staffProfiles.status, "active"),
    )).limit(1);

  const allocations = profile ? await db.select({
    classId: classes.id,
    className: classes.name,
    stream: classes.stream,
    grade: schoolGradeLevels.label,
    academicYear: academicYears.name,
    subject: schoolSubjects.name,
  }).from(classSubjects)
    .innerJoin(classes, eq(classSubjects.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(schoolSubjects, eq(classSubjects.subjectId, schoolSubjects.id))
    .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
    .where(and(
      eq(classSubjects.schoolId, membership.schoolId),
      eq(classSubjects.teacherProfileId, profile.id),
    ))
    .orderBy(asc(schoolGradeLevels.grade), asc(classes.name), asc(schoolSubjects.name)) : [];

  const classMap = new Map<string, {
    id: string;
    name: string;
    stream: string | null;
    grade: string;
    academicYear: string;
    subjects: string[];
  }>();
  for (const item of allocations) {
    const current = classMap.get(item.classId);
    if (current) current.subjects.push(item.subject);
    else classMap.set(item.classId, {
      id: item.classId,
      name: item.className,
      stream: item.stream,
      grade: item.grade,
      academicYear: item.academicYear,
      subjects: [item.subject],
    });
  }
  const assignedClasses = [...classMap.values()];
  const classIds = assignedClasses.map(item => item.id);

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
    ))
    .orderBy(asc(students.fullName)) : [];

  const learnersByClass = new Map<string, typeof rosterRows>();
  for (const learner of rosterRows) {
    const current = learnersByClass.get(learner.classId) ?? [];
    current.push(learner);
    learnersByClass.set(learner.classId, current);
  }

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <a className="auth-brand" href="/teacher"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div>
      </header>
      <section className="workspace-content">
        <a className="back-link" href="/teacher">← Teacher workspace</a>
        <div className="eyebrow">Teaching</div>
        <h1>My classes</h1>
        <p className="auth-muted">{membership.schoolName} · Your assigned classes, learning areas and active learner lists.</p>

        <div className="workspace-status">
          <div><span>Assigned classes</span><strong>{assignedClasses.length}</strong></div>
          <div><span>Active learners in these classes</span><strong>{rosterRows.length}</strong></div>
        </div>

        {!profile ? (
          <div className="workspace-notice">
            <strong>Your teacher profile is not available</strong>
            <p>Ask the school administrator to check that your staff record is active and linked to this account.</p>
          </div>
        ) : assignedClasses.length ? (
          <div style={{ display: "grid", gap: 18 }}>
            {assignedClasses.map((classItem) => {
              const learners = learnersByClass.get(classItem.id) ?? [];
              return (
                <article className="admin-stat-card" key={classItem.id} style={{ padding: 22 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, alignItems: "start" }}>
                    <div>
                      <span>{classItem.grade} · {classItem.academicYear}</span>
                      <strong style={{ display: "block", fontSize: 19, margin: "7px 0" }}>
                        {classItem.name}{classItem.stream ? " · " + classItem.stream : ""}
                      </strong>
                      <small>Learning areas: {classItem.subjects.join(", ")}</small>
                    </div>
                    <span style={{ padding: "7px 10px", borderRadius: 20, background: "#e8f3ef", color: "var(--brand)", fontSize: 11, fontWeight: 700 }}>
                      {learners.length} {learners.length === 1 ? "learner" : "learners"}
                    </span>
                  </div>
                  <div style={{ marginTop: 18, overflowX: "auto" }}>
                    {learners.length ? (
                      <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 12 }}>
                        <thead><tr>
                          <th style={{ padding: "10px 8px", borderBottom: "1px solid var(--line)" }}>#</th>
                          <th style={{ padding: "10px 8px", borderBottom: "1px solid var(--line)" }}>Learner name</th>
                          <th style={{ padding: "10px 8px", borderBottom: "1px solid var(--line)" }}>Admission number</th>
                        </tr></thead>
                        <tbody>{learners.map((learner, index) => (
                          <tr key={learner.studentId}>
                            <td style={{ padding: "10px 8px", borderBottom: "1px solid var(--line)", color: "var(--muted)" }}>{index + 1}</td>
                            <td style={{ padding: "10px 8px", borderBottom: "1px solid var(--line)", fontWeight: 700 }}>{learner.fullName}</td>
                            <td style={{ padding: "10px 8px", borderBottom: "1px solid var(--line)" }}>{learner.admissionNumber}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    ) : (
                      <p className="auth-muted">No active learners are enrolled in this class yet.</p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="workspace-notice">
            <strong>No classes assigned yet</strong>
            <p>Your school administrator needs to assign you to a class and learning area in Curriculum Management. Your class lists will appear here after those assignments are saved.</p>
          </div>
        )}
      </section>
    </main>
  );
}
