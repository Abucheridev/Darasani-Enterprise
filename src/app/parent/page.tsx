import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { academicYears, classes, guardians, schoolMemberships, schools, studentEnrollments, studentGuardians, students, schoolGradeLevels, studentAttendance } from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";
import WorkspaceNavigation from "@/components/workspace-navigation";
import AssessmentProgress from "@/components/assessment-progress";
import CommunicationsCenter from "@/components/communications-center";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
};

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
    .where(inArray(studentGuardians.guardianId, linked.map(g => g.guardianId))) : [];

  const childIds = [...new Set(childRows.map(child => child.id))];
  const attendanceRows = childIds.length ? await db.select({
    studentId: studentAttendance.studentId,
    date: studentAttendance.attendanceDate,
    status: studentAttendance.status,
    note: studentAttendance.note,
    className: classes.name,
  }).from(studentAttendance)
    .innerJoin(studentGuardians, and(
      eq(studentGuardians.studentId, studentAttendance.studentId),
      inArray(studentGuardians.guardianId, linked.map(g => g.guardianId)),
    ))
    .innerJoin(classes, eq(classes.id, studentAttendance.classId))
    .where(and(
      inArray(studentAttendance.studentId, childIds),
      inArray(studentAttendance.schoolId, schoolIds),
    ))
    .orderBy(desc(studentAttendance.attendanceDate))
    .limit(Math.min(childIds.length * 30, 300)) : [];

  const attendanceByChild = new Map<string, typeof attendanceRows>();
  for (const record of attendanceRows) {
    const current = attendanceByChild.get(record.studentId) ?? [];
    if (current.length < 10) current.push(record);
    attendanceByChild.set(record.studentId, current);
  }

  return <main className="workspace-page"><header className="workspace-header">
        <WorkspaceNavigation role="parent" /><a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a><div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div></header><section className="workspace-content"><div className="eyebrow">Parent workspace</div><h1>Welcome, {session.user.name}</h1><p className="auth-muted">Your linked learner records, attendance and assessment updates.</p><div id="children" />{memberships.map(s => <h2 key={s.schoolId}>{s.schoolName}</h2>)}<div id="progress" />{childRows.length ? childRows.map(child => {
    const records = attendanceByChild.get(child.id) ?? [];
    const counts = records.reduce((total, record) => {
      total[record.status] = (total[record.status] ?? 0) + 1;
      return total;
    }, {} as Record<string, number>);
    return <article className="admin-stat-card" key={child.id} style={{ marginBottom: 16 }}>
      <strong>{child.name}</strong>
      <p>{child.admission} · {child.grade ?? "Grade pending"} · {child.className ?? "Class pending"} · {child.year ?? "Year pending"}</p>
      <div style={{ marginTop: 16 }}>
        <strong>Attendance</strong>
        {records.length ? <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, margin: "10px 0" }}>
            {(["present", "absent", "late", "excused"] as const).map(status => <span key={status}><small>{statusLabels[status]}: </small><strong>{counts[status] ?? 0}</strong></span>)}
          </div>
          <p className="auth-muted">Most recent attendance records</p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead><tr><th style={{ padding: "8px 6px" }}>Date</th><th style={{ padding: "8px 6px" }}>Class</th><th style={{ padding: "8px 6px" }}>Status</th><th style={{ padding: "8px 6px" }}>Note</th></tr></thead>
              <tbody>{records.map((record, index) => <tr key={record.date + "-" + index}>
                <td style={{ padding: "8px 6px", borderTop: "1px solid var(--border, #e5e7eb)" }}>{new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(record.date + "T00:00:00Z"))}</td>
                <td style={{ padding: "8px 6px", borderTop: "1px solid var(--border, #e5e7eb)" }}>{record.className}</td>
                <td style={{ padding: "8px 6px", borderTop: "1px solid var(--border, #e5e7eb)" }}>{statusLabels[record.status] ?? record.status}</td>
                <td style={{ padding: "8px 6px", borderTop: "1px solid var(--border, #e5e7eb)" }}>{record.note || "—"}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </> : <p className="auth-muted">No attendance records have been published for this learner yet. Once the school records attendance, updates will appear here.</p>}
      </div>
    </article>;
  }) : <div className="workspace-notice"><strong>No learner records linked yet</strong><p>Contact your school administrator to link your parent account to a learner.</p></div>}<section id="notifications" style={{ marginTop: "28px" }}><div className="eyebrow">School updates</div><h2>Communications & notifications</h2><CommunicationsCenter schoolName={memberships[0]?.schoolName || "School"} /></section><AssessmentProgress schoolIds={schoolIds} learners={childRows.map(child => ({ id: child.id, name: child.name, admissionNumber: child.admission }))} /></section></main>;
}
