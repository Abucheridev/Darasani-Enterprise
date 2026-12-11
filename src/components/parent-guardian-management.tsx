"use client";

import { useEffect, useState, type FormEvent } from "react";

type Learner = { id: string; fullName: string; admissionNumber: string };
type GuardianRow = { id: string; fullName: string; phone: string; email: string | null; userId: string | null; studentId: string | null; studentName: string | null; admissionNumber: string | null; relationship: string | null };

export default function ParentGuardianManagement({ learners }: { learners: Learner[] }) {
  const [rows, setRows] = useState<GuardianRow[]>([]);
  const [studentId, setStudentId] = useState(learners[0]?.id ?? "");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [relationship, setRelationship] = useState("Parent");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");

  async function load() {
    const response = await fetch("/api/people/guardians", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load guardians.");
    setRows(data.guardians);
  }
  useEffect(() => { load().catch(e => setError(e instanceof Error ? e.message : "Could not load guardians.")); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice(""); setInviteUrl("");
    try {
      const response = await fetch("/api/people/guardians", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phone, email, studentId, relationship }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save guardian.");
      setInviteUrl(data.invitationUrl || "");
      setNotice(data.invitationUrl ? "Guardian linked. Copy the one-time invitation link and share it privately with the parent." : "Guardian linked successfully. Add an email address if you want to create an account invitation.");
      setFullName(""); setPhone(""); setEmail("");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save guardian."); }
    finally { setBusy(false); }
  }

  return <section className="people-columns" style={{ marginTop: 28 }}>
    <form className="admin-form-panel" onSubmit={submit}>
      <div className="panel-heading"><span className="eyebrow">Family access</span><h2>Link a parent or guardian</h2><p>Connect a guardian to a learner. Add an email address to generate a secure, single-use account invitation.</p></div>
      <label>Parent / guardian full name<input required minLength={2} maxLength={160} value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Full name" /></label>
      <label>Phone number<input required maxLength={32} value={phone} onChange={e => setPhone(e.target.value)} placeholder="+254…" /></label>
      <label>Email address (needed for portal access)<input type="email" maxLength={320} value={email} onChange={e => setEmail(e.target.value)} placeholder="parent@example.com" /></label>
      <label>Relationship<select value={relationship} onChange={e => setRelationship(e.target.value)}><option>Parent</option><option>Mother</option><option>Father</option><option>Guardian</option><option>Other</option></select></label>
      <label>Link to learner<select required value={studentId} onChange={e => setStudentId(e.target.value)}><option value="">Choose learner</option>{learners.map(s => <option key={s.id} value={s.id}>{s.fullName} · {s.admissionNumber}</option>)}</select></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {inviteUrl && <div className="workspace-notice"><strong>Parent invitation link</strong><p>This link expires in 7 days and can be used once. It is not emailed automatically.</p><input readOnly value={inviteUrl} aria-label="Parent invitation link" /><button type="button" className="primary-button" onClick={() => navigator.clipboard.writeText(inviteUrl).then(() => setNotice("Invitation link copied. Share it privately with the parent."))}>Copy invitation link</button></div>}
      <button className="primary-button" disabled={busy || !learners.length}>{busy ? "Saving guardian…" : "Save guardian & create invitation"}</button>
      {!learners.length && <p className="form-hint">Register a learner before linking a parent or guardian.</p>}
    </form>
    <section className="admin-list-panel">
      <div className="panel-heading"><span className="eyebrow">Family directory</span><h2>Parents & guardians</h2><p>Guardian contacts linked to this school's learners.</p></div>
      {rows.length ? rows.map((g, i) => <article className="people-list-item" key={g.id + (g.studentId || String(i))}><div><strong>{g.fullName}</strong><span>{g.phone}{g.email ? " · " + g.email : ""}</span><small>{g.relationship || "Guardian"} of {g.studentName || "learner not linked"}{g.admissionNumber ? " · " + g.admissionNumber : ""}</small></div><span className="status-pill">{g.userId ? "Portal active" : "No portal"}</span></article>) : <div className="empty-state">No parent or guardian records yet.</div>}
    </section>
  </section>;
}
