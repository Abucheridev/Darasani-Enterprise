"use client";
import { useEffect, useState } from "react";
type FileRow = { id: string; fileName: string; fileSize: number };
type Submission = { submissionId: string; studentId: string; learnerName: string; admissionNumber: string; answerText: string | null; status: string; submittedAt: string; reviewNote: string | null; marksAwarded: number | null; feedback: string | null; files: FileRow[] };
export default function AssessmentSubmissionReview({ assessmentId }: { assessmentId: string }) {
  const [rows, setRows] = useState<Submission[]>([]);
  const [notes, setNotes] = useState<Record<string,string>>({});
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/assessments/submissions?assessmentId=" + encodeURIComponent(assessmentId), { cache: "no-store" });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not load submissions.");
      setRows(data.submissions || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load submissions."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, [assessmentId]);
  async function returnWork(row: Submission) {
    setBusyId(row.submissionId); setError("");
    try {
      const response = await fetch("/api/assessments/submissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "return", assessmentId, submissionId: row.submissionId, note: notes[row.submissionId] || "" }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not return this work.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not return this work."); }
    finally { setBusyId(""); }
  }
  if (loading) return <p className="form-hint">Loading learner submissions…</p>;
  return <section className="submission-review">
    <div className="assessment-section-heading"><div><div className="eyebrow">Student work</div><h3>Assignment submissions</h3><p>{rows.length} submissions received. Marks are entered in the learner results section below.</p></div><button type="button" className="secondary-button" onClick={() => void load()}>Refresh</button></div>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {!rows.length ? <p className="auth-muted">No learners have submitted this assignment yet.</p> : rows.map(row => <article className="submission-review-card" key={row.submissionId}>
      <div className="assessment-card-main"><div><strong>{row.learnerName}</strong><p>{row.admissionNumber} · {row.status.replace("_"," ")} · {new Date(row.submittedAt).toLocaleString("en-KE",{dateStyle:"medium",timeStyle:"short"})}</p></div><span className={"assessment-status " + row.status}>{row.status}</span></div>
      {row.answerText ? <div className="submission-answer"><strong>Student answer</strong><p>{row.answerText}</p></div> : <p className="auth-muted">No written answer; learner submitted file(s).</p>}
      {row.files.length ? <div className="assessment-progress-attachments"><strong>Submitted files</strong>{row.files.map(file => <a key={file.id} href={"/api/assessments/submissions/files/" + file.id}>📎 {file.fileName} · {(file.fileSize/1024).toFixed(0)} KB</a>)}</div> : null}
      {row.reviewNote ? <p className="form-hint">Previous feedback: {row.reviewNote}</p> : null}
      {row.status !== "marked" ? <div className="submission-return"><label>Feedback / correction instructions<textarea rows={2} maxLength={1500} value={notes[row.submissionId] ?? ""} onChange={e => setNotes(current => ({...current,[row.submissionId]:e.target.value}))} placeholder="Explain what the learner should correct, if returning this work." /></label><button type="button" className="secondary-button" disabled={!!busyId} onClick={() => void returnWork(row)}>{busyId === row.submissionId ? "Returning…" : "Return for correction"}</button></div> : <p className="form-hint">This submission has been marked.</p>}
    </article>)}
  </section>;
}
