"use client";

import { useEffect, useState } from "react";

type Learner = { id: string; fullName: string; admissionNumber: string };
type RecordRow = { id: string; studentId: string; [key: string]: unknown };
type Data = { learners: Learner[]; profiles: RecordRow[]; incidents: RecordRow[]; welfareCases: RecordRow[] };

export default function LearnerHealthWelfare() {
  const [data, setData] = useState<Data | null>(null);
  const [studentId, setStudentId] = useState("");
  const [kind, setKind] = useState("profile");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const response = await fetch("/api/health-welfare", { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Could not load records.");
    setData(body);
  }
  useEffect(() => { refresh().catch((e) => setError(e.message)); }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!studentId) { setError("Select a learner first."); return; }
    setBusy(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = Object.fromEntries(form.entries());
    payload.studentId = studentId;
    payload.action = kind === "profile" ? "save_health_profile" : kind === "incident" ? "record_incident" : "create_welfare_case";
    payload.parentNotified = form.has("parentNotified");
    payload.referredForCare = form.has("referredForCare");
    try {
      const response = await fetch("/api/health-welfare", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save record.");
      formElement.reset();
      setNotice("Record saved.");
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save record."); }
    finally { setBusy(false); }
  }

  if (!data && error) return <p role="alert" className="auth-error">{error}</p>;
  if (!data) return <p className="auth-muted">Loading confidential records…</p>;
  const learner = data.learners.find((item) => item.id === studentId);
  return (
    <div className="auth-form">
      <div className="auth-card">
        <strong>Confidential learner records</strong>
        <p className="auth-muted">Access is currently restricted to school administrators and every view or change is recorded in an audit log. Do not enter unnecessary medical or counselling details.</p>
        <div className="dashboard-stat-grid">
          <div className="dashboard-stat"><strong>{data.profiles.length}</strong><span>Health profiles</span></div>
          <div className="dashboard-stat"><strong>{data.incidents.length}</strong><span>Health incidents</span></div>
          <div className="dashboard-stat"><strong>{data.welfareCases.length}</strong><span>Welfare cases</span></div>
        </div>
      </div>
      <div className="auth-card">
        <h2>Record learner information</h2>
        <label className="auth-label">Learner
          <select className="auth-input" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            <option value="">Select a learner</option>
            {data.learners.map((item) => <option key={item.id} value={item.id}>{item.fullName} · {item.admissionNumber}</option>)}
          </select>
        </label>
        <div className="workspace-tabs">
          <button type="button" className={kind === "profile" ? "active" : ""} onClick={() => setKind("profile")}>Health profile</button>
          <button type="button" className={kind === "incident" ? "active" : ""} onClick={() => setKind("incident")}>Incident</button>
          <button type="button" className={kind === "welfare" ? "active" : ""} onClick={() => setKind("welfare")}>Welfare case</button>
        </div>
        <form className="auth-form" onSubmit={save}>
          {kind === "profile" ? <>
            <label className="auth-label">Allergies<textarea className="auth-input" name="allergies" rows={2} /></label>
            <label className="auth-label">Medical conditions<textarea className="auth-input" name="medicalConditions" rows={2} /></label>
            <label className="auth-label">Prescribed medication<textarea className="auth-input" name="prescribedMedication" rows={2} /></label>
            <label className="auth-label">Emergency instructions<textarea className="auth-input" name="emergencyInstructions" rows={2} /></label>
            <label className="auth-label">Accessibility / support needs<textarea className="auth-input" name="accessibilitySupport" rows={2} /></label>
            <label className="auth-label">Emergency contact name<input className="auth-input" name="emergencyContactName" /></label>
            <label className="auth-label">Emergency contact phone<input className="auth-input" name="emergencyContactPhone" /></label>
          </> : kind === "incident" ? <>
            <label className="auth-label">Incident type<select className="auth-input" name="incidentType"><option value="injury">Injury</option><option value="illness">Illness</option><option value="emergency">Emergency</option><option value="other">Other</option></select></label>
            <label className="auth-label">Date and time<input className="auth-input" type="datetime-local" name="occurredAt" required /></label>
            <label className="auth-label">Location<input className="auth-input" name="location" /></label>
            <label className="auth-label">Description<textarea className="auth-input" name="description" rows={3} required /></label>
            <label className="auth-label">Action taken<textarea className="auth-input" name="actionTaken" rows={3} required /></label>
            <label><input type="checkbox" name="parentNotified" /> Parent / guardian notified</label>
            <label><input type="checkbox" name="referredForCare" /> Referred for medical care</label>
          </> : <>
            <label className="auth-label">Case type<select className="auth-input" name="caseType"><option value="wellbeing">Wellbeing</option><option value="counselling">Counselling</option><option value="safeguarding">Safeguarding</option><option value="attendance_support">Attendance support</option><option value="other">Other</option></select></label>
            <label className="auth-label">Brief concern summary<input className="auth-input" name="concernSummary" maxLength={500} required /></label>
            <label className="auth-label">Confidential notes<textarea className="auth-input" name="confidentialNotes" rows={4} /></label>
            <label className="auth-label">Follow-up due<input className="auth-input" type="date" name="followUpDue" /></label>
          </>}
          <button className="auth-button" type="submit" disabled={busy || !studentId}>{busy ? "Saving…" : "Save record"}</button>
        </form>
        {notice ? <p role="status" className="auth-success">{notice}</p> : null}
        {error ? <p role="alert" className="auth-error">{error}</p> : null}
      </div>
      <div className="auth-card">
        <h2>Recent records{learner ? " — " + learner.fullName : ""}</h2>
        {learner ? <>
          <h3>Health profile</h3>
          {data.profiles.filter((r) => r.studentId === studentId).map((r) => <p key={r.id} className="auth-muted">Last updated: {String(r.updatedAt ?? "")}</p>)}
          <h3>Health incidents</h3>
          {data.incidents.filter((r) => r.studentId === studentId).map((r) => <p key={r.id}>{String(r.incidentType)} · {String(r.occurredAt)} — {String(r.description)}</p>)}
          <h3>Welfare cases</h3>
          {data.welfareCases.filter((r) => r.studentId === studentId).map((r) => <p key={r.id}>{String(r.caseType)} · {String(r.status)} · Follow-up: {String(r.followUpDue ?? "Not set")}</p>)}
        </> : <p className="auth-muted">Select a learner to review their records.</p>}
      </div>
    </div>
  );
}
