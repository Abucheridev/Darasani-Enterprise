import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import StudentSubmissionPanel from "@/components/student-submission-panel";
import {
  assessmentAttachments, assessmentResults, assessmentSubmissions, assessments, classes, schoolGradeLevels,
  schoolSubjects, studentEnrollments, students,
} from "@/lib/db/schema";

type LearnerRef = { id: string; name: string; admissionNumber: string };
function safeDescription(value: string) {
  const allowed = ["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "h3", "blockquote", "div"];
  return value
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*\/?\s*([a-z0-9]+)(?:\s+[^>]*)?>/gi, (tag, name: string) =>
      allowed.includes(name.toLowerCase())
        ? (tag.trim().startsWith("</") ? "</" + name.toLowerCase() + ">" : "<" + name.toLowerCase() + ">")
        : "");
}

type ProgressRow = {
  studentId: string;
  assessmentId: string;
  title: string;
  description: string | null;
  type: string;
  totalMarks: number;
  dueDate: string | null;
  subject: string;
  className: string;
  stream: string | null;
  grade: string;
  marksAwarded: number | null;
  feedback: string | null;
  submissionStatus: string | null;
  submissionNote: string | null;
  submissionAnswer: string | null;
};

export default async function AssessmentProgress({
  schoolIds,
  learners,
  canSubmit = false,
}: {
  schoolIds: string[];
  learners: LearnerRef[];
  canSubmit?: boolean;
}) {
  const studentIds = [...new Set(learners.map(item => item.id))];
  if (!studentIds.length || !schoolIds.length) return null;
  let rows: ProgressRow[];
  try {
  rows = await getDb().select({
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
    submissionStatus: assessmentSubmissions.status,
    submissionNote: assessmentSubmissions.reviewNote,\n    submissionAnswer: assessmentSubmissions.answerText,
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
    .leftJoin(assessmentSubmissions, and(
      eq(assessmentSubmissions.assessmentId, assessments.id),
      eq(assessmentSubmissions.studentId, students.id),
    ))
    .where(and(
      inArray(studentEnrollments.studentId, studentIds),
      inArray(studentEnrollments.schoolId, schoolIds),
      eq(studentEnrollments.status, "active"),
      eq(students.status, "active"),
    ))
    .orderBy(desc(assessments.createdAt))
    .limit(Math.min(studentIds.length * 40, 400));
  } catch (error) {
    console.error("[assessment-progress] Could not load assessment data", { message: error instanceof Error ? error.message.slice(0, 120) : "Unknown error" });
    return <section className="assessment-progress"><div className="eyebrow">Learning progress</div><h2>Published assignments & results</h2><p className="auth-muted">Assessment records will appear here once the school database update is applied.</p></section>;
  }

  const attachmentRows = rows.length ? await getDb().select({
    id: assessmentAttachments.id,
    assessmentId: assessmentAttachments.assessmentId,
    fileName: assessmentAttachments.fileName,
    fileSize: assessmentAttachments.fileSize,
  }).from(assessmentAttachments).where(inArray(assessmentAttachments.assessmentId, [...new Set(rows.map(row => row.assessmentId))])) : [];
  const attachmentsByAssessment = new Map<string, typeof attachmentRows>();
  for (const file of attachmentRows) {
    const current = attachmentsByAssessment.get(file.assessmentId) ?? [];
    current.push(file);
    attachmentsByAssessment.set(file.assessmentId, current);
  }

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
            <div><strong>{item.title}</strong><p>{item.grade} {item.className}{item.stream ? " · " + item.stream : ""} · {item.subject}</p><small>{item.type} · {item.totalMarks} marks{item.dueDate ? " · Due " + item.dueDate : ""}</small>{item.description ? <div className="assessment-progress-description" dangerouslySetInnerHTML={{ __html: safeDescription(item.description) }} /> : null}
            {(attachmentsByAssessment.get(item.assessmentId) ?? []).length ? <div className="assessment-progress-attachments"><strong>Attachments</strong>{(attachmentsByAssessment.get(item.assessmentId) ?? []).map(file => <a key={file.id} href={"/api/assessments/attachments/" + file.id} target="_blank" rel="noreferrer">📎 {file.fileName} · {(file.fileSize / 1024).toFixed(0)} KB</a>)}</div> : null}</div>
            <div className="assessment-progress-mark">{item.marksAwarded === null ? <span>Awaiting mark</span> : <><strong>{item.marksAwarded}/{item.totalMarks}</strong><span>{Math.round(item.marksAwarded / item.totalMarks * 100)}%</span></>}</div>
            <StudentSubmissionPanel assessmentId={item.assessmentId} initialStatus={item.submissionStatus} initialNote={item.submissionNote} initialAnswer={item.submissionAnswer} canSubmit={canSubmit} />
            {item.feedback ? <p className="assessment-progress-feedback"><strong>Teacher feedback:</strong> {item.feedback}</p> : null}
          </div>)}
        </div> : <p className="auth-muted">No published assignments or results are available yet.</p>}
      </article>;
    })}
  </section>;
}
