"use client";
import { useState, type FormEvent } from "react";
type Props = { assessmentId: string; initialStatus: string | null; initialNote: string | null; initialAnswer: string | null; canSubmit: boolean };
export default function StudentSubmissionPanel({ assessmentId, initialStatus, initialNote, initialAnswer, canSubmit }: Props) {
  const [answer, setAnswer] = useState(initialAnswer || "");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const locked = !!status && status !== "returned";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const form = new FormData(); form.append("assessmentId", assessmentId); form.append("answerText", answer);
    files.forEach(file => form.append("files", file));
    try {
      const response = await fetch("/api/assessments/submissions", { method: "POST", body: form, signal: AbortSignal.timeout(60000) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your work could not be submitted.");
      setStatus(data.status); setAnswer(""); setFiles([]); setNotice(data.status === "late" ? "Submitted successfully. This submission is recorded as late." : "Your work has been submitted successfully.");
    } catch (e) { setError(e instanceof Error ? e.message : "Submission failed."); }
    finally { setBusy(false); }
  }
  const statusLabel = status === "late" ? "Submitted late" : status === "returned" ? "Returned for correction" : status === "marked" ? "Marked" : status === "submitted" ? "Submitted" : "Not submitted";
  if (!canSubmit) return <div className="submission-status"><strong>Submission status: {statusLabel}</strong>{initialNote ? <p>{initialNote}</p> : null}</div>;
  return <div className="student-submission">
    <div className="submission-status"><strong>Submission status: {statusLabel}</strong>{initialNote ? <p>Teacher feedback: {initialNote}</p> : null}</div>
    {locked ? <p className="form-hint">Your work is with your teacher. If corrections are needed, your teacher will return it and enable resubmission.</p> :
      <form onSubmit={submit}>
        <label>Your answer (optional if attaching a file)<textarea rows={5} maxLength={12000} value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Write your answer or explain the work you are submitting." /></label>
        <label>Attach your completed work<input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp" onChange={e => setFiles(Array.from(e.target.files || []))} /></label>
        <p className="form-hint">Up to 5 files, maximum 3 MB each. PDF, Word, Excel, PowerPoint and common image formats.</p>
        {files.length ? <ul className="assessment-selected-files">{files.map((file, index) => <li key={file.name + index}>{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</li>)}</ul> : null}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {notice ? <p className="form-success" role="status">{notice}</p> : null}
        <button className="primary-button" disabled={busy || (!answer.trim() && !files.length)}>{busy ? "Submitting…" : status === "returned" ? "Resubmit corrected work" : "Submit assignment"}</button>
      </form>}
  </div>;
}
