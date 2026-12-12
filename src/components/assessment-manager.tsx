"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import AssessmentSubmissionReview from "@/components/assessment-submission-review";

type Allocation = {
  classId: string;
  className: string;
  stream: string | null;
  grade: string;
  academicYearId: string;
  academicYear: string;
  subjectId: string;
  subjectName: string;
};
type Assessment = {
  id: string;
  title: string;
  description: string | null;
  type: "assignment" | "quiz" | "test" | "exam" | "project";
  totalMarks: number;
  dueDate: string | null;
  status: "draft" | "published" | "closed";
  classId: string;
  subjectId: string;
  className: string;
  stream: string | null;
  grade: string;
  subjectName: string;
  createdAt: string;
};
type Learner = {
  studentId: string;
  enrollmentId: string;
  fullName: string;
  admissionNumber: string;
  marksAwarded: number | null;
  feedback: string | null;
};
type ApiData = {
  error?: string;
  allocations?: Allocation[];
  assessments?: Assessment[];
  selectedAssessment?: Assessment;
  learners?: Learner[];
};

export default function AssessmentManager({ schoolName }: { schoolName: string }) {
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [selected, setSelected] = useState<Assessment | null>(null);
  const [learners, setLearners] = useState<Learner[]>([]);
  const [allocationKey, setAllocationKey] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const editorRef = useRef<HTMLDivElement>(null);
  const [type, setType] = useState<Assessment["type"]>("assignment");
  const [totalMarks, setTotalMarks] = useState("100");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load(assessmentId = "") {
    setLoading(true);
    setError("");
    try {
      const url = assessmentId ? "/api/assessments?assessmentId=" + encodeURIComponent(assessmentId) : "/api/assessments";
      const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(30000) });
      const data: ApiData = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load assessments.");
      const nextAllocations = data.allocations || [];
      setAllocations(nextAllocations);
      setAssessments(data.assessments || []);
      if (!allocationKey && nextAllocations.length) {
        setAllocationKey(nextAllocations[0].classId + "|" + nextAllocations[0].subjectId);
      }
      setSelected(data.selectedAssessment || null);
      setLearners((data.learners || []).map(row => ({
        ...row,
        marksAwarded: row.marksAwarded,
        feedback: row.feedback || "",
      })));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load assessments.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function createAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const [classId, subjectId] = allocationKey.split("|");
    try {
      const response = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", classId, subjectId, title, description, type, totalMarks, dueDate }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Assessment could not be created.");
      if (files.length) {
        const upload = new FormData();
        upload.append("assessmentId", data.assessmentId);
        files.forEach(file => upload.append("files", file));
        const uploaded = await fetch("/api/assessments/attachments", { method: "POST", body: upload, signal: AbortSignal.timeout(60000) });
        const uploadData = await uploaded.json();
        if (!uploaded.ok) throw new Error(uploadData.error || "The draft was created, but its attachments could not be uploaded. Reopen the draft and try again.");
      }
      setTitle("");
      setDescription("");
      setFiles([]);
      if (editorRef.current) editorRef.current.innerHTML = "";
      setDueDate("");
      setNotice("Assessment saved as a draft" + (files.length ? " with " + files.length + " attachment(s)." : ".") + " Publish it when it is ready for learners.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Assessment could not be created.");
    } finally {
      setBusy(false);
    }
  }

  async function publishAssessment() {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish", assessmentId: selected.id }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Assessment could not be published.");
      setNotice("Assessment published. Learners and linked parents can now view it.");
      await load(selected.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Assessment could not be published.");
    } finally {
      setBusy(false);
    }
  }

  async function saveResults(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    const records = learners.filter(row => row.marksAwarded !== null)
      .map(row => ({ studentId: row.studentId, marksAwarded: Number(row.marksAwarded), feedback: row.feedback || "" }));
    if (!records.length) {
      setError("Enter at least one learner mark before saving.");
      setBusy(false);
      return;
    }
    try {
      const response = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_results", assessmentId: selected.id, records }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Results could not be saved.");
      setNotice("Saved results for " + data.saved + " learners.");
      await load(selected.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Results could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  function updateLearner(studentId: string, patch: Partial<Learner>) {
    setLearners(rows => rows.map(row => row.studentId === studentId ? { ...row, ...patch } : row));
  }

  return (
    <div className="assessment-workspace">
      <div className="academic-topline">
        <div><strong>{schoolName}</strong><span>Assignments, tests and learner results</span></div>
        <div className="academic-counts"><span>{assessments.length} assessments</span><span>{assessments.filter(item => item.status === "published").length} published</span></div>
      </div>

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {notice ? <p className="form-success" role="status">{notice}</p> : null}

      <section className="assessment-create">
        <div className="assessment-section-heading"><div><div className="eyebrow">New assessment</div><h2>Create an assignment or test</h2><p>Choose one of your allocated class and subject combinations.</p></div></div>
        {!allocations.length && !loading ? (
          <div className="workspace-notice"><strong>No class-subject allocations found</strong><p>Your school administrator must assign classes and learning areas to your teacher profile before you can create assessments.</p></div>
        ) : (
          <form className="admin-form-panel assessment-form" onSubmit={createAssessment}>
            <label>Class and subject
              <select required value={allocationKey} onChange={event => setAllocationKey(event.target.value)}>
                {allocations.map(item => <option key={item.classId + "|" + item.subjectId} value={item.classId + "|" + item.subjectId}>{item.grade} {item.className}{item.stream ? " · " + item.stream : ""} — {item.subjectName} ({item.academicYear})</option>)}
              </select>
            </label>
            <label>Title<input required maxLength={180} value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Fractions practice assignment" /></label>
            <div className="assessment-editor-field">
              <label htmlFor="assessment-rich-editor">Instructions / assignment content</label>
              <div className="assessment-editor-toolbar" role="toolbar" aria-label="Text formatting">
                <button type="button" onClick={() => { editorRef.current?.focus(); document.execCommand("bold"); }}>B</button>
                <button type="button" onClick={() => { editorRef.current?.focus(); document.execCommand("italic"); }}><em>I</em></button>
                <button type="button" onClick={() => { editorRef.current?.focus(); document.execCommand("underline"); }}><u>U</u></button>
                <button type="button" onClick={() => { editorRef.current?.focus(); document.execCommand("insertUnorderedList"); }}>• List</button>
                <button type="button" onClick={() => { editorRef.current?.focus(); document.execCommand("insertOrderedList"); }}>1. List</button>
                <button type="button" onClick={() => { editorRef.current?.focus(); document.execCommand("formatBlock", false, "h3"); }}>Heading</button>
                <button type="button" onClick={() => { editorRef.current?.focus(); document.execCommand("removeFormat"); }}>Clear</button>
              </div>
              <div id="assessment-rich-editor" ref={editorRef} className="assessment-rich-editor" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" data-placeholder="Write the assignment instructions, questions, steps and submission guidance…" onInput={() => setDescription(editorRef.current?.innerHTML || "")} />
              <p className="form-hint">Format text, add headings and lists. Keep the instructions clear and accessible.</p>
            </div>
            <div className="assessment-attachment-field">
              <label htmlFor="assessment-files">Attachments (optional)</label>
              <input id="assessment-files" type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp" onChange={event => setFiles(Array.from(event.target.files || []))} />
              <p className="form-hint">Attach worksheets, reading materials, images or reference documents. Maximum 3 MB per file.</p>
              {files.length ? <ul className="assessment-selected-files">{files.map((file, index) => <li key={file.name + index}>{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB <button type="button" onClick={() => setFiles(current => current.filter((_, i) => i !== index))}>Remove</button></li>)}</ul> : null}
            </div>
            <div className="form-two">
              <label>Assessment type<select value={type} onChange={event => setType(event.target.value as Assessment["type"])}><option value="assignment">Assignment</option><option value="quiz">Quiz</option><option value="test">Test</option><option value="exam">Examination</option><option value="project">Project</option></select></label>
              <label>Maximum marks<input required type="number" min="1" max="10000" step="1" value={totalMarks} onChange={event => setTotalMarks(event.target.value)} /></label>
            </div>
            <label>Due date (optional)<input type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} /></label>
            <p className="form-hint">New assessments are saved as drafts. Learners and parents only see them after you publish.</p>
            <button className="primary-button" disabled={busy || loading || !allocations.length}>{busy ? "Saving…" : "Create draft"}</button>
          </form>
        )}
      </section>

      <section className="assessment-list-section">
        <div className="assessment-section-heading"><div><div className="eyebrow">Assessment register</div><h2>Created assessments</h2><p>Select an assessment to publish it or enter learner marks and feedback.</p></div><button type="button" className="secondary-button" disabled={loading || busy} onClick={() => { setSelected(null); void load(); }}>Refresh</button></div>
        {loading ? <div className="empty-state">Loading assessments…</div> : assessments.length ? (
          <div className="assessment-list">
            {assessments.map(item => (
              <article className={"assessment-card" + (selected?.id === item.id ? " active" : "")} key={item.id}>
                <div className="assessment-card-main">
                  <div><span className={"assessment-status " + item.status}>{item.status}</span><strong>{item.title}</strong><p>{item.grade} {item.className}{item.stream ? " · " + item.stream : ""} · {item.subjectName}</p><small>{item.type.replace("_", " ")} · {item.totalMarks} marks{item.dueDate ? " · Due " + item.dueDate : ""}</small></div>
                  <button type="button" className="secondary-button" disabled={busy} onClick={() => { setNotice(""); void load(item.id); }}>Enter marks</button>
                </div>
              </article>
            ))}
          </div>
        ) : <div className="empty-state">No assessments have been created yet.</div>}
      </section>

      {selected ? (
        <section className="assessment-results-section">
          <div className="assessment-section-heading"><div><div className="eyebrow">Learner results</div><h2>{selected.title}</h2><p>{selected.grade} {selected.className} · {selected.subjectName} · Maximum {selected.totalMarks} marks</p></div></div>
          {selected.status !== "draft" ? <AssessmentSubmissionReview assessmentId={selected.id} /> : null}
          {selected.status === "draft" ? <div className="assessment-publish-row"><p>This assessment is still a draft. Publish it when learners should be able to view the task and any saved results.</p><button type="button" className="primary-button" disabled={busy} onClick={() => void publishAssessment()}>{busy ? "Publishing…" : "Publish assessment"}</button></div> : <p className="form-hint">Published to learners and linked parents. You can continue updating marks and feedback.</p>}
          {learners.length ? (
            <form className="assessment-results-table" onSubmit={saveResults}>
              <div className="assessment-results-heading"><strong>{learners.length} active learners</strong><span>Leave marks blank until assessed. Marks must be whole numbers from 0 to {selected.totalMarks}.</span></div>
              {learners.map((learner, index) => (
                <div className="assessment-result-row" key={learner.studentId}>
                  <div className="assessment-learner"><span>{index + 1}</span><div><strong>{learner.fullName}</strong><small>{learner.admissionNumber}</small></div></div>
                  <label>Marks<input aria-label={"Marks for " + learner.fullName} type="number" min="0" max={selected.totalMarks} step="1" value={learner.marksAwarded ?? ""} onChange={event => updateLearner(learner.studentId, { marksAwarded: event.target.value === "" ? null : Number(event.target.value) })} /></label>
                  <label>Feedback<input aria-label={"Feedback for " + learner.fullName} maxLength={1500} value={learner.feedback || ""} onChange={event => updateLearner(learner.studentId, { feedback: event.target.value })} placeholder="Optional feedback" /></label>
                </div>
              ))}
              <div className="assessment-results-footer"><span>Only entered marks are saved; blank marks are left unchanged.</span><button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save marks & feedback"}</button></div>
            </form>
          ) : <div className="empty-state">No active learners are enrolled in this class for the assessment year.</div>}
        </section>
      ) : null}
    </div>
  );
}
