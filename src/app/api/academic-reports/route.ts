import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, asc, eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import {
  academicYears, assessmentResults, assessments, classes, classSubjects, guardians,
  schoolGradeLevels, schoolMemberships, schoolSubjects, schools, studentGuardians,
  staffProfiles, studentAttendance, studentEnrollments, students,
} from "@/lib/db/schema";
import { learnerCompetencyRecords } from "@/lib/db/competency-schema";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const db = getDb();
  const [membership] = await db.select({
    schoolId: schoolMemberships.schoolId,
    schoolName: schools.name,
    role: schoolMemberships.role,
  }).from(schoolMemberships)
    .innerJoin(schools, eq(schools.id, schoolMemberships.schoolId))
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active")))
    .limit(1);
  if (!membership || !["school_admin", "teacher", "student", "parent"].includes(membership.role))
    return NextResponse.json({ error: "Academic reports are not available to this account." }, { status: 403 });

  const schoolId = membership.schoolId;
  let allowedClassIds: string[] | null = null;
  let allowedSubjectIds: string[] | null = null;
  let allowedStudentIds: string[] | null = null;
  if (membership.role === "teacher") {
    const [profile] = await db.select({ id: staffProfiles.id }).from(staffProfiles)
      .where(and(eq(staffProfiles.userId, session.user.id), eq(staffProfiles.schoolId, schoolId),
        eq(staffProfiles.category, "teaching"), eq(staffProfiles.status, "active"))).limit(1);
    if (!profile) return NextResponse.json({ error: "Your active teaching profile was not found." }, { status: 403 });
    const allocations = await db.select({ classId: classSubjects.classId }).from(classSubjects)
      .where(and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.teacherProfileId, profile.id)));
    allowedClassIds = [...new Set(allocations.map(row => row.classId))];
    allowedSubjectIds = [...new Set((await db.select({ subjectId: classSubjects.subjectId }).from(classSubjects)
      .where(and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.teacherProfileId, profile.id)))).map(row => row.subjectId))];
  } else if (membership.role === "student") {
    const [learner] = await db.select({ id: students.id }).from(students)
      .where(and(eq(students.userId, session.user.id), eq(students.schoolId, schoolId), eq(students.status, "active"))).limit(1);
    allowedStudentIds = learner ? [learner.id] : [];
  } else if (membership.role === "parent") {
    const guardianRows = await db.select({ id: guardians.id }).from(guardians)
      .where(and(eq(guardians.userId, session.user.id), eq(guardians.schoolId, schoolId)));
    const guardianIds = guardianRows.map(row => row.id);
    const linkedRows = guardianIds.length ? await db.select({ studentId: studentGuardians.studentId }).from(studentGuardians)
      .where(and(eq(studentGuardians.schoolId, schoolId), inArray(studentGuardians.guardianId, guardianIds))) : [];
    allowedStudentIds = [...new Set(linkedRows.map(row => row.studentId))];
  }
  if (allowedStudentIds) {
    if (!allowedStudentIds.length) return NextResponse.json({
      schoolName: membership.schoolName, classes: [], years: [], summary: emptySummary(),
      subjects: [], learners: [],
    }, { headers: { "Cache-Control": "no-store" } });
    const enrolments = await db.select({ classId: studentEnrollments.classId }).from(studentEnrollments)
      .where(and(eq(studentEnrollments.schoolId, schoolId), inArray(studentEnrollments.studentId, allowedStudentIds),
        inArray(studentEnrollments.status, ["active", "completed"])));
    allowedClassIds = [...new Set(enrolments.map(row => row.classId))];
  }

  const params = new URL(request.url).searchParams;
  const selectedClassId = params.get("classId") || "";
  const selectedYearId = params.get("yearId") || "";
  if (allowedClassIds && selectedClassId && !allowedClassIds.includes(selectedClassId))
    return NextResponse.json({ error: "That class is not assigned to your teacher account." }, { status: 403 });

  const classFilters = [eq(classes.schoolId, schoolId)];
  if (allowedClassIds) {
    if (!allowedClassIds.length) return NextResponse.json({
      schoolName: membership.schoolName, classes: [], years: [], summary: emptySummary(),
      subjects: [], learners: [],
    }, { headers: { "Cache-Control": "no-store" } });
    classFilters.push(inArray(classes.id, allowedClassIds));
  }
  const classRows = await db.select({
    id: classes.id, name: classes.name, stream: classes.stream,
    grade: schoolGradeLevels.label, yearId: academicYears.id, yearName: academicYears.name,
  }).from(classes)
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
    .where(and(...classFilters))
    .orderBy(asc(academicYears.name), asc(schoolGradeLevels.grade), asc(classes.name));
  const years = [...new Map(classRows.map(row => [row.yearId, { id: row.yearId, name: row.yearName }])).values()];
  const validClassIds = classRows.map(row => row.id);
  if (selectedClassId && !validClassIds.includes(selectedClassId))
    return NextResponse.json({ error: "The selected class is not available in your workspace." }, { status: 403 });
  const chosenClasses = selectedClassId ? [selectedClassId] : validClassIds;
  const chosenYears = selectedYearId ? [selectedYearId] : years.map(row => row.id);
  if (selectedYearId && !years.some(row => row.id === selectedYearId))
    return NextResponse.json({ error: "The selected academic year is not available." }, { status: 403 });
  if (!chosenClasses.length || !chosenYears.length) return NextResponse.json({
    schoolName: membership.schoolName, classes: classRows, years, summary: emptySummary(),
    subjects: [], learners: [],
  }, { headers: { "Cache-Control": "no-store" } });

  const enrollmentFilters = [
    eq(studentEnrollments.schoolId, schoolId),
    inArray(studentEnrollments.status, ["active", "completed"]),
    inArray(classes.id, chosenClasses),
    inArray(academicYears.id, chosenYears),
    inArray(students.status, ["active", "graduated"]),
  ];
  if (allowedStudentIds) enrollmentFilters.push(inArray(studentEnrollments.studentId, allowedStudentIds));
  const enrollmentRows = await db.select({
    enrollmentId: studentEnrollments.id, studentId: students.id, name: students.fullName,
    admissionNumber: students.admissionNumber, classId: classes.id, className: classes.name,
    stream: classes.stream, grade: schoolGradeLevels.label, yearId: academicYears.id,
    yearName: academicYears.name,
  }).from(studentEnrollments)
    .innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .innerJoin(classes, eq(studentEnrollments.classId, classes.id))
    .innerJoin(schoolGradeLevels, eq(classes.gradeLevelId, schoolGradeLevels.id))
    .innerJoin(academicYears, eq(studentEnrollments.academicYearId, academicYears.id))
    .where(and(...enrollmentFilters))
    .orderBy(asc(schoolGradeLevels.grade), asc(classes.name), asc(students.fullName));

  const enrollmentIds = enrollmentRows.map(row => row.enrollmentId);
  if (!enrollmentIds.length) return NextResponse.json({
    schoolName: membership.schoolName, classes: classRows, years,
    summary: emptySummary(), subjects: [], learners: [],
  }, { headers: { "Cache-Control": "no-store" } });

  const [resultRows, attendanceRows, competencyRows] = await Promise.all([
    db.select({
      studentId: assessmentResults.studentId, enrollmentId: assessmentResults.enrollmentId,
      marks: assessmentResults.marksAwarded, total: assessments.totalMarks,
      subjectId: schoolSubjects.id, subject: schoolSubjects.name,
    }).from(assessmentResults)
      .innerJoin(assessments, and(eq(assessmentResults.assessmentId, assessments.id),
        eq(assessments.schoolId, schoolId), eq(assessments.status, "published")))
      .innerJoin(schoolSubjects, eq(assessments.subjectId, schoolSubjects.id))
      .where(and(eq(assessmentResults.schoolId, schoolId), inArray(assessmentResults.enrollmentId, enrollmentIds),
        ...(allowedSubjectIds ? [inArray(assessments.subjectId, allowedSubjectIds)] : []))),
    db.select({
      enrollmentId: studentAttendance.enrollmentId, studentId: studentAttendance.studentId,
      status: studentAttendance.status,
    }).from(studentAttendance)
      .where(and(eq(studentAttendance.schoolId, schoolId), inArray(studentAttendance.enrollmentId, enrollmentIds))),
    db.select({
      enrollmentId: learnerCompetencyRecords.enrollmentId, studentId: learnerCompetencyRecords.studentId,
      level: learnerCompetencyRecords.achievementLevel, competency: learnerCompetencyRecords.competencyCode,
      subjectId: learnerCompetencyRecords.subjectId,
    }).from(learnerCompetencyRecords)
      .where(and(eq(learnerCompetencyRecords.schoolId, schoolId),
        eq(learnerCompetencyRecords.publicationStatus, "published"),
        inArray(learnerCompetencyRecords.enrollmentId, enrollmentIds),
        ...(allowedSubjectIds ? [inArray(learnerCompetencyRecords.subjectId, allowedSubjectIds)] : []))),
  ]);

  const scoreByEnrollment = new Map<string, { sum: number; count: number }>();
  const scoreBySubject = new Map<string, { sum: number; count: number }>();
  for (const row of resultRows) {
    const pct = row.total > 0 ? row.marks / row.total * 100 : 0;
    const s = scoreByEnrollment.get(row.enrollmentId) ?? { sum: 0, count: 0 };
    s.sum += pct; s.count++; scoreByEnrollment.set(row.enrollmentId, s);
    const subject = scoreBySubject.get(row.subjectId) ?? { sum: 0, count: 0 };
    subject.sum += pct; subject.count++; scoreBySubject.set(row.subjectId, subject);
  }
  const attendanceByEnrollment = new Map<string, { present: number; absent: number; late: number; excused: number }>();
  for (const row of attendanceRows) {
    const a = attendanceByEnrollment.get(row.enrollmentId) ?? { present: 0, absent: 0, late: 0, excused: 0 };
    if (row.status in a) a[row.status as keyof typeof a]++;
    attendanceByEnrollment.set(row.enrollmentId, a);
  }
  const competencyByEnrollment = new Map<string, { count: number; emerging: number; developing: number; proficient: number; exceeding: number }>();
  for (const row of competencyRows) {
    const c = competencyByEnrollment.get(row.enrollmentId) ?? { count: 0, emerging: 0, developing: 0, proficient: 0, exceeding: 0 };
    c.count++;
    if (row.level in c) c[row.level as keyof typeof c]++;
    competencyByEnrollment.set(row.enrollmentId, c);
  }

  const learners = enrollmentRows.map(row => {
    const score = scoreByEnrollment.get(row.enrollmentId) ?? { sum: 0, count: 0 };
    const a = attendanceByEnrollment.get(row.enrollmentId) ?? { present: 0, absent: 0, late: 0, excused: 0 };
    const attended = a.present + a.late;
    const attendanceDenominator = a.present + a.absent + a.late;
    const c = competencyByEnrollment.get(row.enrollmentId) ?? { count: 0, emerging: 0, developing: 0, proficient: 0, exceeding: 0 };
    return {
      studentId: row.studentId, enrollmentId: row.enrollmentId, name: row.name,
      admissionNumber: row.admissionNumber, className: row.className, stream: row.stream,
      grade: row.grade, yearName: row.yearName,
      averageScore: score.count ? Math.round(score.sum / score.count * 10) / 10 : null,
      assessmentsMarked: score.count,
      attendanceRate: attendanceDenominator ? Math.round(attended / attendanceDenominator * 1000) / 10 : null,
      attendance: a, competencyRecords: c.count, competencyLevels: c,
    };
  });
  const subjectNames = new Map<string, string>();
  for (const row of resultRows) subjectNames.set(row.subjectId, row.subject);
  const subjects = [...scoreBySubject.entries()].map(([id, score]) => ({
    id, name: subjectNames.get(id) || "Subject",
    averageScore: score.count ? Math.round(score.sum / score.count * 10) / 10 : 0,
    assessmentsMarked: score.count,
  })).sort((a, b) => a.name.localeCompare(b.name));

  const totalAttendance = attendanceRows.reduce((a, row) => {
    if (row.status === "present" || row.status === "late") a.attended++;
    if (row.status !== "excused") a.recorded++;
    return a;
  }, { attended: 0, recorded: 0 });
  const scored = resultRows.map(row => row.total ? row.marks / row.total * 100 : 0);
  const totalLevels = competencyRows.reduce((a, row) => {
    if (row.level in a) a[row.level as keyof typeof a]++;
    return a;
  }, { emerging: 0, developing: 0, proficient: 0, exceeding: 0 });
  const summary = {
    learners: learners.length,
    averageScore: scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length * 10) / 10 : null,
    attendanceRate: totalAttendance.recorded ? Math.round(totalAttendance.attended / totalAttendance.recorded * 1000) / 10 : null,
    assessmentsMarked: resultRows.length,
    competencyEvidence: competencyRows.length,
    competencyLevels: totalLevels,
  };
  return NextResponse.json({ schoolName: membership.schoolName, classes: classRows, years, summary, subjects, learners },
    { headers: { "Cache-Control": "no-store" } });
}

function emptySummary() {
  return { learners: 0, averageScore: null, attendanceRate: null, assessmentsMarked: 0,
    competencyEvidence: 0, competencyLevels: { emerging: 0, developing: 0, proficient: 0, exceeding: 0 } };
}
