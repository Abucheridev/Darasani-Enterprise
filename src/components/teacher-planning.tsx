"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

type Allocation = { classId: string; className: string; stream: string | null; grade: string; academicYearId: string; academicYear: string; subjectId: string; subjectName: string };
type Term = { id: string; name: string; sequence: number; academicYearId: string; academicYear: string };
type Scheme = { id: string; title: string; objectives: string | null; status: string; classId: string; subjectId: string; academicYearId: string; termId: string; className: string; stream: string | null; grade: string; subjectName: string; termName: string; teacherProfileId: string };
type Week = { id: string; schemeId: string; weekNumber: number; startDate: string | null; endDate: string | null; topic: string; subtopic: string | null; learningOutcomes: string | null; learningActivities: string | null; resources: string | null; assessmentMethods: string | null; remarks: string | null };
type Lesson = { id: string; title: string; topic: string; lessonDate: string; status: "planned" | "taught" | "not_taught" | "draft"; specificLearningOutcomes: string | null; learningExperiences: string | null; resources: string | null; assessmentMethods: string | null; reflection: string | null; classId: string; subjectId: string; className: string; stream: string | null; grade: string; subjectName: string; teacherProfileId: string };
type Data = { error?: string; allocations?: Allocation[]; terms?: Term[]; schemes?: Scheme[]; weeks?: Week[]; lessons?: Lesson[]; canManage?: boolean };

const field: React.CSSProperties = { display: "grid", gap: 6, color: "#34445d", fontSize: 12, fontWeight: 700 };
const input: React.CSSProperties = { width: "100%", minHeight: 42, padding: "10px 11px", border: "1px solid #dce4eb", borderRadius: 8, background: "#fff", color: "#172b4d", fontSize: 12 };
const panel: React.CSSProperties = { display: "grid", gap: 13, padding: 20, background: "#fff", border: "1px solid #e7edf3", borderRadius: 12 };

export default function TeacherPlanning() {
  const [data, setData] = useState<Data>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"schemes" | "lessons">("schemes");
  const [allocationKey, setAllocationKey] = useState("");
  const [termId, setTermId] = useState("");
  const [schemeId, setSchemeId] = useState("");
  const [schemeTitle, setSchemeTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [weekNumber, setWeekNumber] = useState("1");
  const [weekTopic, setWeekTopic] = useState("");
  const [weekSubtopic, setWeekSubtopic] = useState("");
  const [weekOutcomes, setWeekOutcomes] = useState("");
  const [weekActivities, setWeekActivities] = useState("");
  const [weekResources, setWeekResources] = useState("");
  const [weekAssessment, setWeekAssessment] = useState("");
  const [weekStart, setWeekStart] = useState("");
  const [weekEnd, setWeekEnd] = useState("");
  const [lessonDate, setLessonDate] = useState(new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" }));
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonTopic, setLessonTopic] = useState("");
  const [lessonOutcomes, setLessonOutcomes] = useState("");
  const [lessonActivities, setLessonActivities] = useState("");
  const [lessonResources, setLessonResources] = useState("");
  const [lessonAssessment, setLessonAssessment] = useState("");

  const allocations = data.allocations || [];
  const selectedAllocation = allocations.find(a => a.classId + "|" + a.subjectId === allocationKey) || allocations[0];
  const matchingTerms = useMemo(() => (data.terms || []).filter(t => t.academicYearId === selectedAllocation?.academicYearId), [data.terms, selectedAllocation?.academicYearId]);
  const selectedScheme = (data.schemes || []).find(s => s.id === schemeId);

  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/teacher-planning", { cache: "no-store", signal: AbortSignal.timeout(30000) });
      const result: Data = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load teacher planning.");
      setData(result);
      if (!allocationKey && result.allocations?.length) setAllocationKey(result.allocations[0].classId + "|" + result.allocations[0].subjectId);
      if (!termId && result.terms?.length) setTermId(result.terms[0].id);
      if (!schemeId && result.schemes?.length) setSchemeId(result.schemes[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load teacher planning."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function submit(action: string, payload: Record<string, unknown>) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/teacher-planning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...payload }), signal: AbortSignal.timeout(30000) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save the planning record.");
      setNotice("Saved successfully.");
      await load();
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save the planning record."); return false; }
    finally { setBusy(false); }
  }

  async function createScheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAllocation) return;
    const ok = await submit("create_scheme", { classId: selectedAllocation.classId, subjectId: selectedAllocation.subjectId, termId, title: schemeTitle, objectives });
    if (ok) { setSchemeTitle(""); setObjectives(""); setTab("schemes"); }
  }
  async function addWeek(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schemeId) { setError("Create or select a scheme of work first."); return; }
    const ok = await submit("add_week", { schemeId, weekNumber, topic: weekTopic, subtopic: weekSubtopic, outcomes: weekOutcomes, activities: weekActivities, resources: weekResources, assessmentMethods: weekAssessment, startDate: weekStart, endDate: weekEnd });
    if (ok) { setWeekTopic(""); setWeekSubtopic(""); setWeekOutcomes(""); setWeekActivities(""); setWeekResources(""); setWeekAssessment(""); }
  }
  async function createLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAllocation) return;
    const ok = await submit("create_lesson", { classId: selectedAllocation.classId, subjectId: selectedAllocation.subjectId, lessonDate, title: lessonTitle, topic: lessonTopic, outcomes: lessonOutcomes, activities: lessonActivities, resources: lessonResources, assessmentMethods: lessonAssessment });
    if (ok) { setLessonTitle(""); setLessonTopic(""); setLessonOutcomes(""); setLessonActivities(""); setLessonResources(""); setLessonAssessment(""); }
  }

  if (loading) return <div style={panel}>Loading teacher planning workspace…</div>;
  if (!data.canManage) return <div style={panel}><strong>Teacher planning is view-only for administrators.</strong><p style={{ margin: 0, color: "#66758c", fontSize: 12 }}>Teachers create schemes of work and lesson plans from their assigned classes and subjects.</p></div>;

  return <section style={{ display: "grid", gap: 16, marginTop: 18 }}>
    {error ? <p role="alert" style={{ margin: 0, color: "#b42318", background: "#fff1f0", border: "1px solid #ffd4d1", padding: 12, borderRadius: 8, fontSize: 12 }}>{error}</p> : null}
    {notice ? <p role="status" style={{ margin: 0, color: "#176b57", background: "#e8f3ef", padding: 12, borderRadius: 8, fontSize: 12 }}>{notice}</p> : null}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <button type="button" onClick={() => setTab("schemes")} aria-pressed={tab === "schemes"} style={{ ...input, width: "auto", padding: "10px 16px", background: tab === "schemes" ? "#176b57" : "#fff", color: tab === "schemes" ? "#fff" : "#172b4d", cursor: "pointer" }}>Schemes of work</button>
      <button type="button" onClick={() => setTab("lessons")} aria-pressed={tab === "lessons"} style={{ ...input, width: "auto", padding: "10px 16px", background: tab === "lessons" ? "#176b57" : "#fff", color: tab === "lessons" ? "#fff" : "#172b4d", cursor: "pointer" }}>Lesson plans</button>
    </div>

    <div style={panel}>
      <div><strong>{tab === "schemes" ? "Create a scheme of work" : "Prepare a lesson"}</strong><p style={{ margin: "5px 0 0", color: "#66758c", fontSize: 12 }}>Only your school-assigned classes and learning areas are available.</p></div>
      <label style={field}>Class and subject
        <select style={input} value={allocationKey} onChange={e => setAllocationKey(e.target.value)}>
          {allocations.map(a => <option key={a.classId + "|" + a.subjectId} value={a.classId + "|" + a.subjectId}>{a.grade} · {a.className}{a.stream ? " " + a.stream : ""} — {a.subjectName} ({a.academicYear})</option>)}
        </select>
      </label>
      {tab === "schemes" ? <form onSubmit={createScheme} style={{ display: "grid", gap: 12 }}>
        <label style={field}>Academic term
          <select style={input} value={termId} onChange={e => setTermId(e.target.value)} required>
            <option value="">Select term</option>{matchingTerms.map(t => <option key={t.id} value={t.id}>{t.name} · {t.academicYear}</option>)}
          </select>
        </label>
        <label style={field}>Scheme title<input style={input} value={schemeTitle} onChange={e => setSchemeTitle(e.target.value)} placeholder="e.g. Term 1 Mathematics Scheme" maxLength={180} required /></label>
        <label style={field}>Term objectives<textarea style={{ ...input, minHeight: 82 }} value={objectives} onChange={e => setObjectives(e.target.value)} placeholder="Broad learning intentions for this term" /></label>
        <button className="primary-button" disabled={busy || !allocations.length || !matchingTerms.length}>{busy ? "Saving…" : "Create scheme of work"}</button>
      </form> : <form onSubmit={createLesson} style={{ display: "grid", gap: 12 }}>
        <label style={field}>Lesson date<input type="date" style={input} value={lessonDate} onChange={e => setLessonDate(e.target.value)} required /></label>
        <label style={field}>Lesson title<input style={input} value={lessonTitle} onChange={e => setLessonTitle(e.target.value)} placeholder="e.g. Introduction to fractions" required maxLength={180} /></label>
        <label style={field}>Topic<input style={input} value={lessonTopic} onChange={e => setLessonTopic(e.target.value)} required maxLength={180} /></label>
        <label style={field}>Specific learning outcomes<textarea style={{ ...input, minHeight: 72 }} value={lessonOutcomes} onChange={e => setLessonOutcomes(e.target.value)} /></label>
        <label style={field}>Learning experiences and activities<textarea style={{ ...input, minHeight: 90 }} value={lessonActivities} onChange={e => setLessonActivities(e.target.value)} /></label>
        <label style={field}>Learning resources<textarea style={{ ...input, minHeight: 65 }} value={lessonResources} onChange={e => setLessonResources(e.target.value)} /></label>
        <label style={field}>Assessment methods<textarea style={{ ...input, minHeight: 65 }} value={lessonAssessment} onChange={e => setLessonAssessment(e.target.value)} /></label>
        <button className="primary-button" disabled={busy || !allocations.length}>{busy ? "Saving…" : "Save lesson plan"}</button>
      </form>}
    </div>

    {tab === "schemes" ? <>
      <div style={panel}><strong>My schemes of work ({(data.schemes || []).length})</strong>
        {(data.schemes || []).map(s => <article key={s.id} style={{ borderTop: "1px solid #e7edf3", paddingTop: 12, display: "grid", gap: 7 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><strong>{s.title}</strong><span style={{ color: "#66758c", fontSize: 11 }}>{s.termName} · {s.status}</span></div>
          <span style={{ color: "#66758c", fontSize: 12 }}>{s.grade} · {s.className}{s.stream ? " " + s.stream : ""} · {s.subjectName}</span>
          {s.objectives ? <p style={{ margin: 0, fontSize: 12, lineHeight: 1.6 }}>{s.objectives}</p> : null}
          <button type="button" className="secondary-button" onClick={() => setSchemeId(s.id)} style={{ justifySelf: "start" }}>Plan weekly coverage</button>
          {schemeId === s.id ? <div style={{ display: "grid", gap: 10, padding: 12, background: "#f8fafb", borderRadius: 9 }}>
            <strong style={{ fontSize: 12 }}>Weekly coverage</strong>
            {(data.weeks || []).filter(w => w.schemeId === s.id).map(w => <div key={w.id} style={{ fontSize: 12, borderBottom: "1px solid #e7edf3", paddingBottom: 8 }}><b>Week {w.weekNumber}: {w.topic}</b>{w.subtopic ? " · " + w.subtopic : ""}<p style={{ margin: "4px 0", color: "#66758c" }}>{w.learningOutcomes || "Learning outcomes not added."}</p></div>)}
            <form onSubmit={addWeek} style={{ display: "grid", gap: 9 }}>
              <label style={field}>Week number<input style={input} type="number" min="1" max="60" value={weekNumber} onChange={e => setWeekNumber(e.target.value)} required /></label>
              <label style={field}>Topic<input style={input} style2={undefined as never} value={weekTopic} onChange={e => setWeekTopic(e.target.value)} required maxLength={180} /></label>
              <label style={field}>Subtopic<input style={input} value={weekSubtopic} onChange={e => setWeekSubtopic(e.target.value)} maxLength={180} /></label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <label style={field}>Week starts<input style={input} type="date" value={weekStart} onChange={e => setWeekStart(e.target.value)} /></label>
                <label style={field}>Week ends<input style={input} type="date" value={weekEnd} onChange={e => setWeekEnd(e.target.value)} /></label>
              </div>
              <label style={field}>Learning outcomes<textarea style={{ ...input, minHeight: 60 }} value={weekOutcomes} onChange={e => setWeekOutcomes(e.target.value)} /></label>
              <label style={field}>Learning activities<textarea style={{ ...input, minHeight: 60 }} value={weekActivities} onChange={e => setWeekActivities(e.target.value)} /></label>
              <label style={field}>Resources<input style={input} value={weekResources} onChange={e => setWeekResources(e.target.value)} /></label>
              <label style={field}>Assessment methods<input style={input} value={weekAssessment} onChange={e => setWeekAssessment(e.target.value)} /></label>
              <button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Add week to scheme"}</button>
            </form>
          </div> : null}
        </article>)}
        {!data.schemes?.length ? <p style={{ margin: 0, color: "#66758c", fontSize: 12 }}>No schemes of work have been created yet.</p> : null}
      </div>
    </> : <div style={panel}><strong>Lesson plans and teaching progress ({(data.lessons || []).length})</strong>
      {(data.lessons || []).map(lesson => <article key={lesson.id} style={{ borderTop: "1px solid #e7edf3", paddingTop: 12, display: "grid", gap: 7 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><strong>{lesson.title}</strong><span style={{ fontSize: 11, color: "#66758c" }}>{lesson.lessonDate}</span></div>
        <span style={{ fontSize: 12, color: "#66758c" }}>{lesson.grade} · {lesson.className}{lesson.stream ? " " + lesson.stream : ""} · {lesson.subjectName} · {lesson.topic}</span>
        {lesson.specificLearningOutcomes ? <p style={{ margin: 0, fontSize: 12 }}>Outcomes: {lesson.specificLearningOutcomes}</p> : null}
        {lesson.learningExperiences ? <p style={{ margin: 0, fontSize: 12 }}>Activities: {lesson.learningExperiences}</p> : null}
        <label style={field}>Teaching progress
          <select style={input} value={lesson.status} disabled={busy} onChange={e => void submit("update_lesson", { id: lesson.id, status: e.target.value, reflection: lesson.reflection || "" })}>
            <option value="planned">Planned</option><option value="taught">Taught</option><option value="not_taught">Not taught</option>
          </select>
        </label>
        <details><summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 700 }}>Add or view lesson reflection</summary>
          <ReflectionEditor initialValue={lesson.reflection || ""} busy={busy} onSave={reflection => submit("update_lesson", { id: lesson.id, status: lesson.status, reflection })} />
        </details>
      </article>)}
      {!data.lessons?.length ? <p style={{ margin: 0, color: "#66758c", fontSize: 12 }}>No lesson plans have been created yet.</p> : null}
    </div>}
  </section>;
}

function ReflectionEditor({ initialValue, busy, onSave }: { initialValue: string; busy: boolean; onSave: (value: string) => Promise<boolean> }) {
  const [value, setValue] = useState(initialValue);
  return <div style={{ display: "grid", gap: 8, marginTop: 9 }}><textarea aria-label="Lesson reflection" style={{ ...input, minHeight: 75 }} value={value} onChange={e => setValue(e.target.value)} /><button type="button" className="secondary-button" disabled={busy} onClick={() => void onSave(value)}>Save reflection</button></div>;
}
