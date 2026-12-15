"use client";

import { useEffect, useMemo, useState } from "react";

type Learner = {
  studentId: string; enrollmentId: string; name: string; admissionNumber: string;
  className: string; stream: string | null; grade: string; yearName: string;
  averageScore: number | null; assessmentsMarked: number; attendanceRate: number | null;
  attendance: { present: number; absent: number; late: number; excused: number };
  competencyRecords: number;
  competencyLevels: { emerging: number; developing: number; proficient: number; exceeding: number };
};
type ReportData = {
  error?: string; schoolName?: string;
  classes: { id: string; name: string; stream: string | null; grade: string; yearId: string; yearName: string }[];
  years: { id: string; name: string }[];
  summary: { learners: number; averageScore: number | null; attendanceRate: number | null; assessmentsMarked: number; competencyEvidence: number; competencyLevels: { emerging: number; developing: number; proficient: number; exceeding: number } };
  subjects: { id: string; name: string; averageScore: number; assessmentsMarked: number }[];
  learners: Learner[];
};

const card: React.CSSProperties = { background: "#fff", border: "1px solid #e7edf3", borderRadius: 12, padding: 16 };
const muted: React.CSSProperties = { color: "#66758c", fontSize: 12 };
const th: React.CSSProperties = { padding: "10px 9px", borderBottom: "1px solid #e7edf3", textAlign: "left", fontSize: 11, color: "#66758c", whiteSpace: "nowrap" };
const td: React.CSSProperties = { padding: "11px 9px", borderBottom: "1px solid #eef1f4", fontSize: 12, whiteSpace: "nowrap" };

export default function AcademicReports({ audience = "staff" }: { audience?: "staff" | "student" | "parent" }) {
  const [data, setData] = useState<ReportData | null>(null);
  const [classId, setClassId] = useState("");
  const [yearId, setYearId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(nextClass = classId, nextYear = yearId) {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams();
      if (nextClass) query.set("classId", nextClass);
      if (nextYear) query.set("yearId", nextYear);
      const response = await fetch("/api/academic-reports?" + query.toString(), { cache: "no-store", signal: AbortSignal.timeout(30000) });
      const result: ReportData = await response.json();
      if (!response.ok) throw new Error(result.error || "Reports could not be loaded.");
      setData(result);
    } catch (e) { setError(e instanceof Error ? e.message : "Reports could not be loaded."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load("", ""); }, []);

  const csv = useMemo(() => {
    if (!data) return "";
    const columns = ["Learner", "Admission number", "Grade", "Class", "Academic year", "Average score (%)", "Assessments marked", "Attendance rate (%)", "Present", "Absent", "Late", "Excused", "Competency evidence", "Emerging", "Developing", "Proficient", "Exceeding"];
    const quote = (value: unknown) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
    return [columns, ...data.learners.map(row => [
      row.name, row.admissionNumber, row.grade, row.className + (row.stream ? " " + row.stream : ""), row.yearName,
      row.averageScore ?? "Not available", row.assessmentsMarked, row.attendanceRate ?? "Not available",
      row.attendance.present, row.attendance.absent, row.attendance.late, row.attendance.excused,
      row.competencyRecords, row.competencyLevels.emerging, row.competencyLevels.developing,
      row.competencyLevels.proficient, row.competencyLevels.exceeding,
    ])].map(row => row.map(quote).join(",")).join("\r\n");
  }, [data]);

  function exportCsv() {
    if (!csv) return;
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "darasani-academic-report.csv"; link.click();
    URL.revokeObjectURL(url);
  }

  const classSummaries = useMemo(() => {
    if (!data) return [];
    const groups = new Map<string, { label: string; learners: number; scoreTotal: number; scoreCount: number; attendanceTotal: number; attendanceCount: number }>();
    for (const row of data.learners) {
      const key = row.grade + "|" + row.className + "|" + row.yearName;
      const group = groups.get(key) ?? {
        label: row.grade + " · " + row.className + (row.stream ? " " + row.stream : "") + " · " + row.yearName,
        learners: 0, scoreTotal: 0, scoreCount: 0, attendanceTotal: 0, attendanceCount: 0,
      };
      group.learners++;
      if (row.averageScore !== null) { group.scoreTotal += row.averageScore; group.scoreCount++; }
      if (row.attendanceRate !== null) { group.attendanceTotal += row.attendanceRate; group.attendanceCount++; }
      groups.set(key, group);
    }
    return [...groups.values()].map(group => ({
      label: group.label, learners: group.learners,
      averageScore: group.scoreCount ? Math.round(group.scoreTotal / group.scoreCount * 10) / 10 : null,
      attendanceRate: group.attendanceCount ? Math.round(group.attendanceTotal / group.attendanceCount * 10) / 10 : null,
    })).sort((a, b) => a.label.localeCompare(b.label));
  }, [data]);

  const summary = data?.summary;
  const scopeDescription = audience === "student"
    ? "This report contains only your own academic records and published competency evidence."
    : audience === "parent"
      ? "This report contains only learners linked to your parent account and records available to parents."
      : "Teachers only see their allocated classes and subjects; school administrators can review school-wide records.";
  return <section style={{ display: "grid", gap: 16, marginTop: 22 }}>
    <div style={{ ...card, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", justifyContent: "space-between" }}>
      <div><strong>Report filters</strong><p style={{ ...muted, margin: "5px 0 0" }}>Filter by academic year and class. {scopeDescription}</p></div>
      <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
        <label style={{ display: "grid", gap: 5, fontSize: 11, color: "#526178" }}>Academic year
          <select value={yearId} onChange={e => { setYearId(e.target.value); void load(classId, e.target.value); }} style={{ minWidth: 150, padding: 10, border: "1px solid #dce4eb", borderRadius: 8, background: "#fff" }}>
            <option value="">All available years</option>{data?.years.map(y => <option key={y.id} value={y.id}>{y.name}</option>)}
          </select>
        </label>
        <label style={{ display: "grid", gap: 5, fontSize: 11, color: "#526178" }}>Class
          <select value={classId} onChange={e => { setClassId(e.target.value); void load(e.target.value, yearId); }} style={{ minWidth: 170, padding: 10, border: "1px solid #dce4eb", borderRadius: 8, background: "#fff" }}>
            <option value="">All classes</option>{data?.classes.filter(c => !yearId || c.yearId === yearId).map(c => <option key={c.id} value={c.id}>{c.grade} · {c.name}{c.stream ? " " + c.stream : ""} · {c.yearName}</option>)}
          </select>
        </label>
        <button type="button" className="primary-button" onClick={exportCsv} disabled={!data?.learners.length}>Export CSV</button>
      </div>
    </div>
    {error ? <p role="alert" className="form-error">{error}</p> : null}
    {loading ? <div style={card}>Loading academic reports…</div> : null}
    {!loading && data && summary ? <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
        {[
          ["Learners", String(summary.learners)],
          ["Average assessment score", summary.averageScore === null ? "—" : summary.averageScore + "%"],
          ["Attendance rate", summary.attendanceRate === null ? "—" : summary.attendanceRate + "%"],
          ["Marked results", String(summary.assessmentsMarked)],
          ["Published CBE evidence", String(summary.competencyEvidence)],
        ].map(([label, value]) => <article key={label} style={card}><span style={muted}>{label}</span><strong style={{ display: "block", fontSize: 25, marginTop: 8 }}>{value}</strong></article>)}
      </div>
      <div style={{ ...card, display: "grid", gap: 10 }}>
        <div><strong>CBE achievement distribution</strong><p style={{ ...muted, margin: "5px 0 0" }}>Published competency evidence records in the selected report scope.</p></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(110px,1fr))", gap: 10 }}>
          {Object.entries(summary.competencyLevels).map(([level, count]) => <div key={level} style={{ background: "#f7f9fb", borderRadius: 9, padding: 12 }}><span style={{ ...muted, textTransform: "capitalize" }}>{level}</span><strong style={{ display: "block", fontSize: 20, marginTop: 4 }}>{count}</strong></div>)}
        </div>
      </div>
      <div style={{ ...card, overflowX: "auto" }}>
        <strong>Subject performance</strong><p style={muted}>Average percentage across published assessments with recorded marks.</p>
        {data.subjects.length ? <table style={{ width: "100%", borderCollapse: "collapse" }}><thead><tr><th style={th}>Subject</th><th style={th}>Average score</th><th style={th}>Marks recorded</th></tr></thead><tbody>{data.subjects.map(s => <tr key={s.id}><td style={td}>{s.name}</td><td style={td}>{s.averageScore}%</td><td style={td}>{s.assessmentsMarked}</td></tr>)}</tbody></table> : <p style={muted}>No published assessment marks are available for this selection.</p>}
      </div>
      <div style={{ ...card, overflowX: "auto" }}>
        <strong>Class performance</strong><p style={muted}>Average learner results and attendance by class in the selected report scope.</p>
        {classSummaries.length ? <table style={{ width: "100%", borderCollapse: "collapse" }}><thead><tr><th style={th}>Class</th><th style={th}>Learners</th><th style={th}>Average score</th><th style={th}>Attendance</th></tr></thead><tbody>{classSummaries.map(group => <tr key={group.label}><td style={td}>{group.label}</td><td style={td}>{group.learners}</td><td style={td}>{group.averageScore === null ? "—" : group.averageScore + "%"}</td><td style={td}>{group.attendanceRate === null ? "—" : group.attendanceRate + "%"}</td></tr>)}</tbody></table> : <p style={muted}>No class data is available for this selection.</p>}
      </div>
      <div style={{ ...card, overflowX: "auto" }}>
        <strong>Learner academic reports</strong><p style={muted}>Assessment performance, attendance and published competency evidence per learner.</p>
        {data.learners.length ? <table style={{ width: "100%", borderCollapse: "collapse" }}><thead><tr>{["Learner","Grade / class","Average","Attendance","Marked","CBE evidence"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead><tbody>{data.learners.map(row => <tr key={row.enrollmentId}><td style={td}><strong>{row.name}</strong><br/><span style={muted}>{row.admissionNumber}</span></td><td style={td}>{row.grade} · {row.className}{row.stream ? " " + row.stream : ""}</td><td style={td}>{row.averageScore === null ? "—" : row.averageScore + "%"}</td><td style={td}>{row.attendanceRate === null ? "—" : row.attendanceRate + "%"}</td><td style={td}>{row.assessmentsMarked}</td><td style={td}>{row.competencyRecords}</td></tr>)}</tbody></table> : <p style={muted}>No learner enrolments match these filters.</p>}
      </div>
      <p style={muted}>Reports use recorded marks, attendance entries and published CBE evidence. Missing records are shown as unavailable rather than treated as zero. Assessment averages are descriptive summaries, not official grades.</p>
    </> : null}
  </section>;
}
