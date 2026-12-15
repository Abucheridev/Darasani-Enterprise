"use client";

import { useEffect, useMemo, useState } from "react";

type PortfolioRole = "teacher" | "school_admin" | "student" | "parent";
type Allocation = { classId: string; subjectId: string; className: string; subjectName: string; grade: string; academicYearId: string };
type Learner = { id: string; name: string; admissionNumber: string; enrollmentId: string; classId: string; className: string; grade: string };
type Competency = { code: string; label: string };
type RecordRow = {
  id: string; studentId: string; learnerName: string; admissionNumber: string; className: string; grade: string;
  subjectName: string; competencyCode: string; achievementLevel: string; evidenceType: string; title: string;
  evidenceDescription: string; teacherComment: string | null; nextSteps: string | null;
  publicationStatus: string; createdAt: string; publishedAt: string | null;
};
type PortfolioData = {
  role: PortfolioRole; schoolName: string; competencies: Competency[]; levels: string[];
  evidenceTypes: string[]; allocations: Allocation[]; learners: Learner[]; records: RecordRow[];
};

const panel: React.CSSProperties = { border: "1px solid #e4eaf0", borderRadius: 12, padding: 16, background: "#fff", display: "grid", gap: 12 };
const field: React.CSSProperties = { display: "grid", gap: 6, fontSize: 13, fontWeight: 600, color: "#25364d" };
const input: React.CSSProperties = { width: "100%", border: "1px solid #d5dee8", borderRadius: 8, padding: "10px 11px", background: "#fff", color: "#172b4d", font: "inherit", fontWeight: 400 };
const labels: Record<string, string> = {
  emerging: "Emerging", developing: "Developing", proficient: "Proficient", exceeding: "Exceeding",
  observation: "Observation", project: "Project", practical: "Practical activity", presentation: "Presentation",
  written_work: "Written work", performance: "Performance", peer_activity: "Peer activity", other: "Other",
};

export default function CompetencyPortfolio({ role }: { role: PortfolioRole }) {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [allocationKey, setAllocationKey] = useState("");
  const [studentId, setStudentId] = useState("");
  const [competencyCode, setCompetencyCode] = useState("communication_collaboration");
  const [achievementLevel, setAchievementLevel] = useState("developing");
  const [evidenceType, setEvidenceType] = useState("observation");
  const [title, setTitle] = useState("");
  const [evidenceDescription, setEvidenceDescription] = useState("");
  const [teacherComment, setTeacherComment] = useState("");
  const [nextSteps, setNextSteps] = useState("");
  const [publish, setPublish] = useState(true);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/competencies", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load competency portfolios.");
      setData(result);
      if (result.allocations?.length && !allocationKey) setAllocationKey(result.allocations[0].classId + "|" + result.allocations[0].subjectId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load competency portfolios.");
    } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  const selectedAllocation = data?.allocations.find(a => a.classId + "|" + a.subjectId === allocationKey);
  const learners = useMemo(() => data?.learners.filter(l => l.classId === selectedAllocation?.classId) ?? [], [data, selectedAllocation]);
  const selectedCompetency = data?.competencies.find(c => c.code === competencyCode);
  const canCreate = role === "teacher";

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAllocation) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/competencies", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: selectedAllocation.classId, subjectId: selectedAllocation.subjectId, studentId,
          competencyCode, achievementLevel, evidenceType, title, evidenceDescription,
          teacherComment, nextSteps, publish,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save this record.");
      setTitle(""); setEvidenceDescription(""); setTeacherComment(""); setNextSteps("");
      setNotice(publish ? "Competency evidence saved and published to the learner portfolio." : "Draft saved. It is not visible to learners or parents yet.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this record.");
    } finally { setBusy(false); }
  }

  const competencyCounts = (data?.competencies ?? []).map(c => ({
    ...c, count: (data?.records ?? []).filter(r => r.competencyCode === c.code).length,
  }));

  if (loading) return <div style={panel}><p style={{ margin: 0, color: "#66758c" }}>Loading competency portfolios…</p></div>;
  return <section style={{ display: "grid", gap: 16 }}>
    {error ? <p role="alert" style={{ margin: 0, padding: 12, borderRadius: 8, background: "#fff0f0", color: "#9d2929" }}>{error}</p> : null}
    {notice ? <p role="status" style={{ margin: 0, padding: 12, borderRadius: 8, background: "#eaf5ef", color: "#176b57" }}>{notice}</p> : null}
    <div style={panel}>
      <div><strong>Core competency overview</strong><p style={{ margin: "5px 0 0", color: "#66758c", fontSize: 12 }}>Evidence records grouped by the seven CBC core competencies.</p></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 9 }}>
        {competencyCounts.map(c => <div key={c.code} style={{ background: "#f7f9fb", borderRadius: 9, padding: 12 }}>
          <div style={{ fontSize: 12, color: "#4d5e73" }}>{c.label}</div><strong style={{ fontSize: 22 }}>{c.count}</strong><div style={{ fontSize: 11, color: "#748196" }}>evidence record{c.count === 1 ? "" : "s"}</div>
        </div>)}
      </div>
    </div>

    {canCreate ? <form onSubmit={save} style={panel}>
      <div><strong>Record learner competency evidence</strong><p style={{ margin: "5px 0 0", color: "#66758c", fontSize: 12 }}>Use an observed activity or learner work sample to support your judgement. This is not an examination mark.</p></div>
      <label style={field}>Assigned class and learning area
        <select style={input} value={allocationKey} onChange={e => { setAllocationKey(e.target.value); setStudentId(""); }} required>
          {(data?.allocations ?? []).map(a => <option key={a.classId + "|" + a.subjectId} value={a.classId + "|" + a.subjectId}>{a.grade} · {a.className} — {a.subjectName}</option>)}
        </select>
      </label>
      <label style={field}>Learner
        <select style={input} value={studentId} onChange={e => setStudentId(e.target.value)} required>
          <option value="">Select learner</option>{learners.map(l => <option key={l.id} value={l.id}>{l.name} · {l.admissionNumber}</option>)}
        </select>
      </label>
      <label style={field}>Core competency
        <select style={input} value={competencyCode} onChange={e => setCompetencyCode(e.target.value)}>
          {(data?.competencies ?? []).map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
        </select>
      </label>
      <label style={field}>Achievement judgement
        <select style={input} value={achievementLevel} onChange={e => setAchievementLevel(e.target.value)}>
          {(data?.levels ?? []).map(l => <option key={l} value={l}>{labels[l] ?? l}</option>)}
        </select>
      </label>
      <label style={field}>Evidence type
        <select style={input} value={evidenceType} onChange={e => setEvidenceType(e.target.value)}>
          {(data?.evidenceTypes ?? []).map(t => <option key={t} value={t}>{labels[t] ?? t}</option>)}
        </select>
      </label>
      <label style={field}>Activity or evidence title<input style={input} value={title} onChange={e => setTitle(e.target.value)} maxLength={180} placeholder="e.g. Group investigation on water conservation" required /></label>
      <label style={field}>Evidence description<textarea style={{ ...input, minHeight: 95 }} value={evidenceDescription} onChange={e => setEvidenceDescription(e.target.value)} maxLength={5000} placeholder="Describe what the learner did, produced or demonstrated. Include specific observable behaviour." required /></label>
      <label style={field}>Teacher observation / comment<textarea style={{ ...input, minHeight: 75 }} value={teacherComment} onChange={e => setTeacherComment(e.target.value)} maxLength={3000} placeholder="What did the learner demonstrate?" /></label>
      <label style={field}>Next learning steps<textarea style={{ ...input, minHeight: 75 }} value={nextSteps} onChange={e => setNextSteps(e.target.value)} maxLength={3000} placeholder="What should the learner practise or try next?" /></label>
      <label style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 13, color: "#25364d" }}>
        <input type="checkbox" checked={publish} onChange={e => setPublish(e.target.checked)} /> Publish this record to the learner and linked parent portfolio
      </label>
      <button className="primary-button" disabled={busy || !selectedAllocation || !studentId}>{busy ? "Saving…" : publish ? "Save and publish evidence" : "Save as draft"}</button>
      {!data?.allocations.length ? <p style={{ margin: 0, color: "#9b5b13", fontSize: 12 }}>No teaching allocations found. Ask the school administrator to assign your classes and learning areas.</p> : null}
    </form> : null}

    <div style={panel}>
      <div><strong>{canCreate ? "Learner evidence records" : "Learner competency portfolio"}</strong><p style={{ margin: "5px 0 0", color: "#66758c", fontSize: 12 }}>{canCreate ? "Your allocated classes only. Drafts are visible to teachers; published records are shared with learners and linked parents." : "Only records published by the school are shown here."}</p></div>
      {(data?.records ?? []).length ? (data?.records ?? []).map(record => <article key={record.id} style={{ borderTop: "1px solid #e7edf3", paddingTop: 12, display: "grid", gap: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <strong>{record.title}</strong><span style={{ fontSize: 11, color: record.publicationStatus === "published" ? "#176b57" : "#8a5a12" }}>{record.publicationStatus === "published" ? "Published" : "Draft"}</span>
        </div>
        <div style={{ fontSize: 12, color: "#66758c" }}>{record.learnerName} · {record.grade} {record.className} · {record.subjectName}</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: 12 }}>
          <span style={{ background: "#edf3f8", borderRadius: 20, padding: "4px 9px" }}>{data?.competencies.find(c => c.code === record.competencyCode)?.label ?? record.competencyCode}</span>
          <span style={{ background: "#edf3f8", borderRadius: 20, padding: "4px 9px" }}>{labels[record.achievementLevel] ?? record.achievementLevel}</span>
          <span style={{ background: "#edf3f8", borderRadius: 20, padding: "4px 9px" }}>{labels[record.evidenceType] ?? record.evidenceType}</span>
        </div>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>{record.evidenceDescription}</p>
        {record.teacherComment ? <p style={{ margin: 0, fontSize: 12 }}><b>Teacher observation:</b> {record.teacherComment}</p> : null}
        {record.nextSteps ? <p style={{ margin: 0, fontSize: 12 }}><b>Next steps:</b> {record.nextSteps}</p> : null}
        <small style={{ color: "#748196" }}>{new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(record.createdAt))}</small>
      </article>) : <p style={{ margin: 0, color: "#66758c", fontSize: 12 }}>No competency evidence has been recorded for this portfolio yet.</p>}
    </div>
  </section>;
}
