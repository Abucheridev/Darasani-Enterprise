"use client";

import { useMemo, useState, type FormEvent } from "react";

type Year = { id: string; name: string; startDate: string; endDate: string; isCurrent: boolean };
type Grade = { id: string; label: string; grade: number };
type SchoolClass = { id: string; name: string; stream: string | null; grade: string; year: string };

export default function AcademicSetup({ schoolName, initialYears, initialGrades, initialClasses }: {
  schoolName: string; initialYears: Year[]; initialGrades: Grade[]; initialClasses: SchoolClass[];
}) {
  const [years, setYears] = useState(initialYears);
  const [classes, setClasses] = useState(initialClasses);
  const [activeTab, setActiveTab] = useState<"years" | "classes">("years");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [yearName, setYearName] = useState("2027");
  const [yearStart, setYearStart] = useState("2027-01-01");
  const [yearEnd, setYearEnd] = useState("2027-12-31");
  const [termDates, setTermDates] = useState([
    { startDate: "2027-01-05", endDate: "2027-04-02" },
    { startDate: "2027-04-26", endDate: "2027-08-06" },
    { startDate: "2027-08-30", endDate: "2027-11-26" },
  ]);
  const [isCurrent, setIsCurrent] = useState(true);
  const [classYear, setClassYear] = useState("");
  const [classGrade, setClassGrade] = useState(initialGrades[0]?.id ?? "");
  const [className, setClassName] = useState("A");
  const [stream, setStream] = useState("");

  const currentYearId = useMemo(() => years.find((year) => year.isCurrent)?.id ?? years[0]?.id ?? "", [years]);
  const selectedYear = classYear || currentYearId;

  async function send(payload: Record<string, unknown>) {
    let response: Response;
    try {
      response = await fetch("/api/academics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new Error("The server took too long to respond. Please try again; the form is ready.");
      }
      throw new Error("Could not reach the server. Check your connection and try again.");
    }
    let data: { error?: string; year?: Year; class?: { id: string } };
    try { data = await response.json(); }
    catch { throw new Error("The server returned an unexpected response. Please try again."); }
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }

  async function createYear(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const data = await send({ action: "create_year", name: yearName, startDate: yearStart, endDate: yearEnd, terms: termDates, isCurrent });
      const created: Year = data.year;
      setYears((previous) => [created, ...previous.map((year) => isCurrent ? { ...year, isCurrent: false } : year)]);
      setClassYear(created.id); setNotice("Academic year and all three terms created.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create academic year."); }
    finally { setBusy(false); }
  }

  async function createClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const data = await send({ action: "create_class", academicYearId: selectedYear, gradeLevelId: classGrade, name: className, stream });
      const grade = initialGrades.find((item) => item.id === classGrade);
      const year = years.find((item) => item.id === selectedYear);
      if (grade && year) setClasses((previous) => [...previous, { id: data.class.id, name: className, stream: stream || null, grade: grade.label, year: year.name }]);
      setClassName(""); setStream(""); setNotice("Class created successfully.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create class."); }
    finally { setBusy(false); }
  }

  return (
    <div className="academic-layout">
      <div className="academic-topline"><div><strong>{schoolName}</strong><span>School administration</span></div><div className="academic-counts"><span>{years.length} academic years</span><span>{classes.length} classes</span></div></div>
      <div className="academic-tabs">
        <button type="button" className={activeTab === "years" ? "active" : ""} onClick={() => {setActiveTab("years");setError("");setNotice("");}}>Academic years & terms</button>
        <button type="button" className={activeTab === "classes" ? "active" : ""} onClick={() => {setActiveTab("classes");setError("");setNotice("");}}>Classes & streams</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {activeTab === "years" ? <div className="academic-columns">
        <form className="admin-form-panel" onSubmit={createYear}>
          <div className="panel-heading"><span className="eyebrow">Calendar setup</span><h2>Create academic year</h2><p>Set the school year and its three terms. Dates shown are examples; adjust them to your school calendar.</p></div>
          <label>Academic year name<input required maxLength={40} value={yearName} onChange={(e)=>setYearName(e.target.value)} placeholder="e.g. 2027" /></label>
          <div className="form-two"><label>Year starts<input type="date" required value={yearStart} onChange={(e)=>setYearStart(e.target.value)} /></label><label>Year ends<input type="date" required value={yearEnd} onChange={(e)=>setYearEnd(e.target.value)} /></label></div>
          {termDates.map((term,index)=><div className="term-editor" key={index}><strong>Term {index+1}</strong><div className="form-two">
            <label>Starts<input type="date" required value={term.startDate} onChange={(e)=>setTermDates((items)=>items.map((item,i)=>i===index?{...item,startDate:e.target.value}:item))} /></label>
            <label>Ends<input type="date" required value={term.endDate} onChange={(e)=>setTermDates((items)=>items.map((item,i)=>i===index?{...item,endDate:e.target.value}:item))} /></label>
          </div></div>)}
          <label className="inline-check"><input type="checkbox" checked={isCurrent} onChange={(e)=>setIsCurrent(e.target.checked)} />Set as current academic year</label>
          <button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Create academic year"}</button>
        </form>
        <section className="admin-list-panel"><div className="panel-heading"><span className="eyebrow">School calendar</span><h2>Academic years</h2><p>Existing years and their current status.</p></div>
          {years.length ? years.map((year)=><article className="year-list-item" key={year.id}><div><strong>{year.name}</strong><span>{year.startDate} to {year.endDate}</span></div>{year.isCurrent ? <span className="status-pill">Current</span> : <span className="muted-pill">Archived</span>}</article>) : <div className="empty-state">No academic year has been created yet.</div>}
        </section>
      </div> : <div className="academic-columns">
        <form className="admin-form-panel" onSubmit={createClass}>
          <div className="panel-heading"><span className="eyebrow">Class setup</span><h2>Add a class or stream</h2><p>Create class groups for the grades your school offers.</p></div>
          <label>Academic year<select required value={selectedYear} onChange={(e)=>setClassYear(e.target.value)}><option value="">Choose year</option>{years.map((year)=><option value={year.id} key={year.id}>{year.name}{year.isCurrent?" (Current)":""}</option>)}</select></label>
          <label>Grade<select required value={classGrade} onChange={(e)=>setClassGrade(e.target.value)}>{initialGrades.map((grade)=><option value={grade.id} key={grade.id}>{grade.label}</option>)}</select></label>
          <label>Class name<input required maxLength={80} value={className} onChange={(e)=>setClassName(e.target.value)} placeholder="e.g. A, North, Blue" /></label>
          <label>Stream (optional)<input maxLength={40} value={stream} onChange={(e)=>setStream(e.target.value)} placeholder="e.g. East, West" /></label>
          <button className="primary-button" disabled={busy || years.length===0 || initialGrades.length===0}>{busy ? "Saving…" : "Create class"}</button>
          {years.length===0 && <p className="form-hint">Create an academic year first.</p>}
        </form>
        <section className="admin-list-panel"><div className="panel-heading"><span className="eyebrow">Class register</span><h2>School classes</h2><p>Classes created for each academic year.</p></div>
          {classes.length ? classes.map((item)=><article className="class-list-item" key={item.id}><div><strong>{item.grade} {item.name}</strong><span>{item.year}{item.stream ? " · Stream " + item.stream : ""}</span></div><span className="muted-pill">Class</span></article>) : <div className="empty-state">No classes have been created yet.</div>}
        </section>
      </div>}
    </div>
  );
}
