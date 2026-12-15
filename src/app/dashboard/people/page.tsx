import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  academicYears, classes, guardians, schoolGradeLevels, schoolMemberships,
  schools, staffProfiles, studentEnrollments, studentGuardians, students,
} from "@/lib/db/schema";
import SignOutButton from "@/components/sign-out-button";
import WorkspaceNavigation from "@/components/workspace-navigation";
import PeopleManagement from "@/components/people-management";
import ParentGuardianManagement from "@/components/parent-guardian-management";
import SchoolPeopleActions from "@/components/school-people-actions";

export const dynamic = "force-dynamic";

export default async function PeoplePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const db = getDb();
  const [membership] = await db.select({
    schoolId: schoolMemberships.schoolId,
    schoolName: schools.name,
    role: schoolMemberships.role,
  }).from(schoolMemberships).innerJoin(schools, eq(schoolMemberships.schoolId, schools.id))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active"))).limit(1);
  if (!membership) redirect("/onboarding");
  if (membership.role !== "school_admin") redirect("/dashboard");

  const [studentRows, staffRows, grades, years, classRows] = await Promise.all([
    db.select({
      id: students.id, email: students.email, username: students.username, userId: students.userId, admissionNumber: students.admissionNumber, fullName: students.fullName,
      dateOfBirth: students.dateOfBirth, status: students.status,
      gradeLevelId: studentEnrollments.gradeLevelId, grade: schoolGradeLevels.label,
      academicYearId: studentEnrollments.academicYearId, academicYear: academicYears.name,
      classId: classes.id, className: classes.name, stream: classes.stream,
    }).from(students)
      .leftJoin(studentEnrollments, and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.status, "active")))
      .leftJoin(schoolGradeLevels, eq(studentEnrollments.gradeLevelId, schoolGradeLevels.id))
      .leftJoin(classes, eq(studentEnrollments.classId, classes.id))
      .leftJoin(academicYears, eq(studentEnrollments.academicYearId, academicYears.id))
      .where(eq(students.schoolId, membership.schoolId)).orderBy(students.fullName),
    db.select().from(staffProfiles).where(eq(staffProfiles.schoolId, membership.schoolId)).orderBy(staffProfiles.fullName),
    db.select().from(schoolGradeLevels).where(and(eq(schoolGradeLevels.schoolId, membership.schoolId), eq(schoolGradeLevels.enabled, true))).orderBy(schoolGradeLevels.grade),
    db.select().from(academicYears).where(eq(academicYears.schoolId, membership.schoolId)).orderBy(desc(academicYears.startDate)),
    db.select({
      id: classes.id, name: classes.name, stream: classes.stream,
      gradeLevelId: classes.gradeLevelId, academicYearId: classes.academicYearId,
    }).from(classes).where(eq(classes.schoolId, membership.schoolId)),
  ]);
  const studentIds = studentRows.map((student) => student.id);
  const [guardianRows, guardianLinks] = await Promise.all([
    db.select({
      id: guardians.id, email: guardians.email, userId: guardians.userId,
      fullName: guardians.fullName, phone: guardians.phone,
    }).from(guardians).where(eq(guardians.schoolId, membership.schoolId)).orderBy(guardians.fullName),
    studentIds.length ? db.select({
      studentId: studentGuardians.studentId,
      fullName: guardians.fullName,
      phone: guardians.phone,
      relationship: studentGuardians.relationship,
      isPrimary: studentGuardians.isPrimary,
    }).from(studentGuardians).innerJoin(guardians, eq(studentGuardians.guardianId, guardians.id))
      .where(eq(studentGuardians.schoolId, membership.schoolId)) : Promise.resolve([]),
  ]);
  const initialStudents = studentRows.map((student) => ({
    ...student,
    guardians: guardianLinks.filter((guardian) => guardian.studentId === student.id),
  }));

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <WorkspaceNavigation role="school_admin" />
        <a className="auth-brand" href="/dashboard"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <div className="workspace-user"><span>{session.user.name}</span><SignOutButton /></div>
      </header>
      <section className="workspace-content">
        <a className="back-link" href="/dashboard">← School dashboard</a>
        <div className="eyebrow">People management</div>
        <h1>Students, guardians & staff</h1>
        <p className="auth-muted">Manage learner records, class enrolments, guardian contacts and school personnel.</p>
        <PeopleManagement
          initialStudents={initialStudents}
          initialStaff={staffRows}
          grades={grades.map((grade) => ({ id: grade.id, grade: grade.grade, label: grade.label }))}
          years={years.map((year) => ({ id: year.id, name: year.name, isCurrent: year.isCurrent }))}
          classes={classRows}
        />
        <SchoolPeopleActions people={[
          ...studentRows.map((person) => ({ id: person.id, name: person.fullName, email: person.email, username: person.username, type: "student" as const, detail: person.admissionNumber, linked: Boolean(person.userId), status: person.status })),
          ...staffRows.map((person) => ({ id: person.id, name: person.fullName, email: person.email, type: "staff" as const, detail: person.staffNumber + " · " + (person.category === "teaching" ? "Teaching" : "Non-teaching"), linked: Boolean(person.userId), status: person.status, canInvite: person.category === "teaching" })),
          ...guardianRows.map((person) => ({ id: person.id, name: person.fullName, email: person.email, type: "guardian" as const, detail: "Parent / Guardian · " + person.phone, linked: Boolean(person.userId) })),
        ]} />
        <ParentGuardianManagement learners={studentRows.map((student) => ({ id: student.id, fullName: student.fullName, admissionNumber: student.admissionNumber }))} />
      </section>
    </main>
  );
}
