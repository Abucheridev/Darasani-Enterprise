"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Grade = { id: string; grade: number; label: string };
type SchoolClass = { id: string; name: string; stream: string | null; gradeLevelId: string; grade: string; year: string };
type Subject = { id: string; name: string; category: string; pathway: string | null; gradeLevelId: string; grade: string; gradeNumber: number };
type Teacher = { id: string; name: string; staffNumber: string };
type Allocation = { id: string; classId: string; subjectId: string; teacherProfileId: string | null; className: string; stream: string | null; grade: string; subjectName: string; teacherName: string | null };

export default function CurriculumManager() {
  const [grades, setGrades] = useState<Grade[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [gradeId, setGradeId] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [category, setCategory] = useState("core");
  const [pathway, setPathway] = useState("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedClass = classes.find(item => item.id === classId);
  const matchingSubjects = useMemo(() => subjects.filter(item => item.gradeLevelId === selectedClass?.gradeLevelId), [subjects, selectedClass]);
  const selectedGrade = grades.find(item => item.id === gradeId);

  async function refresh() {
    const response = await fetch("/api/curriculum", { cache: "no-store", signal: AbortSignal.timeout(30000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load curriculum information.");
    setGrades(data.grades ?? []); setClasses(data.classes ?? []); setSubjects(data.subjects ?? []);
    setTeachers(data.teachers ?? []); setAllocations(data.allocations ?? []);
    setGradeId(current => current || data.grades?.[0]?.id || "");
    setClassId(current => current || data.classes?.[0]?.id || "");
  }

  useEffect(() => {
    refresh().catch(e => setError(e instanceof Error ? e.message : "Could not load curriculum information."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!matchingSubjects.some(item => item.id === subjectId)) setSubjectId(matchingSubjects[0]?.id ?? "");
  }, [classId, subjects]);

  async function submit(payload: Record<string, unknown>) {
    let response: Response;
    try {
      response = await fetch("/api/curriculum", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(30000) });
    } catch (e) {
      if (e instanceof DOMException && e.name === "TimeoutError") throw new Error("The server took too long to respond. Please try again.");
      throw new Error("Could not reach the server. Check your connection and try again.");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }

  async function addSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await submit({ action: "add_subject", gradeLevelId: gradeId, name: subjectName, category, pathway });
      await refresh(); setSubjectName(""); setPathway(""); setNotice("Learning area added to the selected grade.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add learning area."); }
    finally { setBusy(false); }
  }

  async function assignSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await submit({ action: "assign_subject", classId, subjectId, teacherProfileId: teacherId });
      await refresh(); setNotice("Learning area assigned to the class.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not assign learning area."); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="empty-state">Loading curriculum workspace…</div>;

  return <div className="academic-layout">
    <div className="academic-topline"><div><strong>Curriculum configuration</strong><span>Manage grade learning areas and class teaching allocations.</span></div>
      <div className="academic-counts"><span>{subjects.length} learning areas</span><span>{allocations.length} class allocations</span></div>
    </div>
    <div className="workspace-notice">
      <strong>Kenya CBE-ready and school-configurable</strong>
      <p>Configure the learning areas your school offers in each grade. Senior School records can be tagged to STEM, Social Sciences, or Arts &amp; Sports Science. Confirm each school's subject offering against the current KICD curriculum designs.</p>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-success" role="status">{notice}</p>}
    {grades.length === 0 && <div className="empty-state">Set up the grades your school offers in Academic Administration before adding learning areas.</div>}
    <div className="academic-columns">
      <form className="admin-form-panel" onSubmit={addSubject}>
        <div className="panel-heading"><span className="eyebrow">Learning area catalogue</span><h2>Add a learning area</h2><p>Learning areas are configured separately for each grade.</p></div>
        <label>Grade<select required value={gradeId} onChange={e => setGradeId(e.target.value)}><option value="">Choose grade</option>{grades.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}</select></label>
        <label>Learning area / subject<input required minLength={2} maxLength={120} value={subjectName} onChange={e => setSubjectName(e.target.value)} placeholder="e.g. Integrated Science" /></label>
        <label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option value="core">Core</option><option value="optional">Optional</option><option value="elective">Elective</option></select></label>
        {selectedGrade && selectedGrade.grade >= 10 && <label>Senior School pathway (optional)<select value={pathway} onChange={e => setPathway(e.target.value)}><option value="">Not pathway-specific</option><option value="STEM">STEM</option><option value="Social Sciences">Social Sciences</option><option value="Arts & Sports Science">Arts &amp; Sports Science</option></select></label>}
        <button className="primary-button" disabled={busy || !gradeId || !subjectName.trim()}>{busy ? "Saving…" : "Add learning area"}</button>
      </form>
      <form className="admin-form-panel" onSubmit={assignSubject}>
        <div className="panel-heading"><span className="eyebrow">Class timetable foundation</span><h2>Assign to a class</h2><p>Connect a grade learning area to a class and optionally nominate its teacher.</p></div>
        <label>Class<select required value={classId} onChange={e => setClassId(e.target.value)}><option value="">Choose class</option>{classes.map(c => <option key={c.id} value={c.id}>{c.grade} {c.name}{c.stream ? " · " + c.stream : ""}</option>)}</select></label>
        <label>Learning area<select required value={subjectId} onChange={e => setSubjectId(e.target.value)}><option value="">Choose learning area</option>{matchingSubjects.map(s => <option key={s.id} value={s.id}>{s.name}{s.pathway ? " · " + s.pathway : ""}</option>)}</select></label>
        <label>Assigned teacher (optional)<select value={teacherId} onChange={e => setTeacherId(e.target.value)}><option value="">Not assigned yet</option>{teachers.map(t => <option key={t.id} value={t.id}>{t.name} · {t.staffNumber}</option>)}</select></label>
        <button className="primary-button" disabled={busy || !classId || !subjectId || matchingSubjects.length === 0}> {busy ? "Saving…" : "Assign learning area"}</button>
        {classes.length === 0 && <p className="form-hint">Create classes in Academic Administration first.</p>}
        {selectedClass && matchingSubjects.length === 0 && <p className="form-hint">Add learning areas for {selectedClass.grade} before assigning them.</p>}
        {teachers.length === 0 && <p className="form-hint">Add teaching staff in People Management to assign teachers.</p>}
      </form>
    </div>
    <section className="admin-list-panel">
      <div className="panel-heading"><span className="eyebrow">Configured curriculum</span><h2>Learning areas by grade</h2><p>Subjects currently configured for this school.</p></div>
      {subjects.length ? grades.map(g => {
        const items = subjects.filter(s => s.gradeLevelId === g.id);
        return items.length ? <div key={g.id} className="year-list-item"><div><strong>{g.label}</strong><span>{items.map(s => s.name + (s.pathway ? " (" + s.pathway + ")" : "")).join(" · ")}</span></div><span className="status-pill">{items.length}</span></div> : null;
      }) : <div className="empty-state">No learning areas configured yet. Add the subjects offered by your school.</div>}
    </section>
    <section className="admin-list-panel">
      <div className="panel-heading"><span className="eyebrow">Teaching allocations</span><h2>Class learning areas &amp; teachers</h2><p>Each assignment links one learning area to one class.</p></div>
      {allocations.length ? allocations.map(a => <article className="class-list-item" key={a.id}><div><strong>{a.grade} {a.className}{a.stream ? " · " + a.stream : ""} — {a.subjectName}</strong><span>{a.teacherName ? "Teacher: " + a.teacherName : "Teacher not assigned"}</span></div><span className={a.teacherName ? "status-pill" : "muted-pill"}>{a.teacherName ? "Assigned" : "Pending"}</span></article>) : <div className="empty-state">No class learning areas assigned yet.</div>}
    </section>
  </div>;
}
