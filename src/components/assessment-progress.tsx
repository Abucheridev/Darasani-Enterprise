import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
  assessmentResults, assessments, classes, schoolGradeLevels,
  schoolSubjects, studentEnrollments, students,
} from "@/lib/db/schema";

type LearnerRef = { id: string; name: string; admissionNumber: string };

export default async function AssessmentProgress({
  schoolIds,
  learners,
}: {
  schoolIds: string[];
  learners: LearnerRef[];
}) {
  const studentIds = [...new Set(learners.map(item => item.id))];
  if (!studentIds.length || !schoolIds.length) return null;
  const rows = await getDb().select({
    studentId: students.id,
    assessmentId: assessments.id,
    title: assessments.title,
    description: assessments.description,
    type: assessments.assessmentType,
    totalMarks: assessments.totalMarks,
    dueDate: assessments.dueDate,
    subject: schoolSubjects.name,
    className: classes.name,
    stream: classes.stream,
    grade: schoolGradeLevels.label,
    marksAwarded: assessmentResults.marksAwarded,
    feedback: assessmentResults.feedback,
  }).from(studentEnrollments)
    .innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .innerJoin(assessments, and(
      eq(assessments.classId, studentEnrollments.classId),
      eq(assessments.academicYearId, studentEnrollments.academicYearId),
      eq(assessments.schoolId, studentEnrollments.schoolId),
      eq(assessments.status, "published"),
    ))
    .innerJoin(schoolSubjects, eq(schoolSubjects.id, assessments.subjectId))
    .innerJoin(classes, eq(classes.id, assessments.classId))
    .innerJoin(schoolGradeLevels, eq(schoolGradeLevels.id, classes.gradeLevelId))
    .leftJoin(assessmentResults, and(
      eq(assessmentResults.assessmentId, assessments.id),
      eq(assessmentResults.studentId, students.id),
    ))
    .where(and(
      inArray(studentEnrollments.studentId, studentIds),
      inArray(studentEnrollments.schoolId, schoolIds),
      eq(studentEnrollments.status, "active"),
      eq(students.status, "active"),
    ))
    .orderBy(desc(assessments.createdAt))
    .limit(Math.min(studentIds.length * 40, 400));

  const rowsByStudent = new Map<string, typeof rows>();
  for (const row of rows) {
    const current = rowsByStudent.get(row.studentId) ?? [];
    if (current.length < 20) current.push(row);
    rowsByStudent.set(row.studentId, current);
  }

  return <section className="assessment-progress">
    <div className="eyebrow">Learning progress</div>
    <h2>Published assignments & results</h2>
    <p className="auth-muted">Only work published by the school appears here. Marks and teacher feedback appear when they have been entered.</p>
    {learners.map(learner => {
      const items = rowsByStudent.get(learner.id) ?? [];
      return <article className="assessment-progress-learner" key={learner.id}>
        <div className="assessment-progress-learner-heading"><strong>{learner.name}</strong><span>{learner.admissionNumber}</span></div>
        {items.length ? <div className="assessment-progress-list">
          {items.map(item => <div className="assessment-progress-item" key={item.assessmentId}>
            <div><strong>{item.title}</strong><p>{item.grade} {item.className}{item.stream ? " · " + item.stream : ""} · {item.subject}</p><small>{item.type} · {item.totalMarks} marks{item.dueDate ? " · Due " + item.dueDate : ""}</small>{item.description ? <p className="assessment-progress-description">{item.description}</p> : null}</div>
            <div className="assessment-progress-mark">{item.marksAwarded === null ? <span>Awaiting mark</span> : <><strong>{item.marksAwarded}/{item.totalMarks}</strong><span>{Math.round(item.marksAwarded / item.totalMarks * 100)}%</span></>}</div>
            {item.feedback ? <p className="assessment-progress-feedback"><strong>Teacher feedback:</strong> {item.feedback}</p> : null}
          </div>)}
        </div> : <p className="auth-muted">No published assignments or results are available yet.</p>}
      </article>;
    })}
  </section>;
}
