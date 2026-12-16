"use client";

import { useEffect, useState } from "react";

type Facility = { id: string; assetName: string; assetTag: string | null; category: string; location: string | null; condition: string };
type Maintenance = { id: string; title: string; description: string; priority: string; status: string; facilityId: string | null };
type Visitor = { id: string; visitorName: string; phone: string | null; organization: string | null; purpose: string; personVisited: string | null; checkInAt: string; checkOutAt: string | null };
type Data = { facilities: Facility[]; maintenance: Maintenance[]; visitors: Visitor[] };
type Tab = "assets" | "maintenance" | "visitors";

export default function SchoolOperations() {
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<Tab>("assets");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const response = await fetch("/api/school-operations", { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Could not load school operations.");
    setData(body);
  }
  useEffect(() => { refresh().catch((e) => setError(e.message)); }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/school-operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save record.");
      form.reset(); setNotice("Record saved successfully."); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save record."); }
    finally { setBusy(false); }
  }
  async function action(payload: Record<string, string>) {
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/school-operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not update record.");
      setNotice("Update saved."); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update record."); }
  }

  if (!data && error) return <p role="alert" className="auth-error">{error}</p>;
  if (!data) return <p className="auth-muted">Loading school operations…</p>;
  const openMaintenance = data.maintenance.filter((item) => item.status === "open" || item.status === "in_progress").length;
  const checkedIn = data.visitors.filter((item) => !item.checkOutAt).length;
  return <div className="auth-form">
    <div className="dashboard-stat-grid">
      <div className="dashboard-stat"><strong>{data.facilities.length}</strong><span>Registered assets</span></div>
      <div className="dashboard-stat"><strong>{openMaintenance}</strong><span>Open maintenance</span></div>
      <div className="dashboard-stat"><strong>{checkedIn}</strong><span>Visitors on site</span></div>
    </div>
    <div className="workspace-tabs">
      <button type="button" className={tab === "assets" ? "active" : ""} onClick={() => setTab("assets")}>Asset register</button>
      <button type="button" className={tab === "maintenance" ? "active" : ""} onClick={() => setTab("maintenance")}>Maintenance</button>
      <button type="button" className={tab === "visitors" ? "active" : ""} onClick={() => setTab("visitors")}>Visitor register</button>
    </div>
    {tab === "assets" ? <>
      <section className="auth-card"><h2>Register school asset</h2>
        <form className="auth-form" onSubmit={submit}>
          <input type="hidden" name="action" value="add_asset" />
          <label className="auth-label">Asset name<input className="auth-input" name="assetName" required maxLength={180} placeholder="e.g. Library desktop computer" /></label>
          <label className="auth-label">Asset tag (optional)<input className="auth-input" name="assetTag" maxLength={80} /></label>
          <label className="auth-label">Category<input className="auth-input" name="category" required maxLength={60} placeholder="Furniture, ICT, laboratory…" /></label>
          <label className="auth-label">Location<input className="auth-input" name="location" maxLength={160} /></label>
          <label className="auth-label">Condition<select className="auth-input" name="condition"><option value="good">Good</option><option value="excellent">Excellent</option><option value="fair">Fair</option><option value="poor">Poor</option><option value="out_of_service">Out of service</option></select></label>
          <label className="auth-label">Date acquired<input className="auth-input" type="date" name="acquiredOn" /></label>
          <label className="auth-label">Notes<textarea className="auth-input" name="notes" rows={2} /></label>
          <button className="auth-button" disabled={busy}>{busy ? "Saving…" : "Add asset"}</button>
        </form>
      </section>
      <section className="auth-card"><h2>Asset register</h2>
        {data.facilities.length ? data.facilities.map((item) => <article key={item.id} className="auth-card"><strong>{item.assetName}</strong><p className="auth-muted">{item.category}{item.assetTag ? " · " + item.assetTag : ""}{item.location ? " · " + item.location : ""}</p><span className="auth-muted">Condition: {item.condition.replaceAll("_", " ")}</span></article>) : <p className="auth-muted">No assets registered yet.</p>}
      </section>
    </> : null}
    {tab === "maintenance" ? <>
      <section className="auth-card"><h2>Report maintenance issue</h2>
        <form className="auth-form" onSubmit={submit}>
          <input type="hidden" name="action" value="report_maintenance" />
          <label className="auth-label">Issue title<input className="auth-input" name="title" required maxLength={180} /></label>
          <label className="auth-label">Related asset<select className="auth-input" name="facilityId"><option value="">General school issue</option>{data.facilities.map((item) => <option key={item.id} value={item.id}>{item.assetName}</option>)}</select></label>
          <label className="auth-label">Description<textarea className="auth-input" name="description" rows={3} required /></label>
          <label className="auth-label">Priority<select className="auth-input" name="priority"><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
          <button className="auth-button" disabled={busy}>{busy ? "Saving…" : "Report issue"}</button>
        </form>
      </section>
      <section className="auth-card"><h2>Maintenance requests</h2>
        {data.maintenance.length ? data.maintenance.map((item) => <article key={item.id} className="auth-card"><strong>{item.title}</strong><p className="auth-muted">{item.description}</p><p>Priority: {item.priority} · Status: {item.status.replaceAll("_", " ")}</p><label className="auth-label">Update status<select className="auth-input" value={item.status} onChange={(e) => action({ action: "update_maintenance", id: item.id, status: e.target.value })}><option value="open">Open</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label></article>) : <p className="auth-muted">No maintenance requests yet.</p>}
      </section>
    </> : null}
    {tab === "visitors" ? <>
      <section className="auth-card"><h2>Sign in visitor</h2>
        <form className="auth-form" onSubmit={submit}>
          <input type="hidden" name="action" value="log_visitor" />
          <label className="auth-label">Visitor full name<input className="auth-input" name="visitorName" required maxLength={160} /></label>
          <label className="auth-label">Phone number<input className="auth-input" name="phone" maxLength={32} /></label>
          <label className="auth-label">Organisation<input className="auth-input" name="organization" maxLength={160} /></label>
          <label className="auth-label">Purpose of visit<input className="auth-input" name="purpose" required maxLength={500} /></label>
          <label className="auth-label">Person / office visited<input className="auth-input" name="personVisited" maxLength={160} /></label>
          <button className="auth-button" disabled={busy}>{busy ? "Saving…" : "Sign in visitor"}</button>
        </form>
      </section>
      <section className="auth-card"><h2>Recent visitors</h2>
        {data.visitors.length ? data.visitors.map((item) => <article key={item.id} className="auth-card"><strong>{item.visitorName}</strong><p className="auth-muted">{item.purpose}{item.organization ? " · " + item.organization : ""}</p><p>{new Date(item.checkInAt).toLocaleString()} · {item.checkOutAt ? "Checked out" : "On site"}</p>{!item.checkOutAt ? <button type="button" className="auth-button" onClick={() => action({ action: "check_out_visitor", id: item.id })}>Check out</button> : null}</article>) : <p className="auth-muted">No visitors recorded yet.</p>}
      </section>
    </> : null}
    {notice ? <p role="status" className="auth-success">{notice}</p> : null}
    {error ? <p role="alert" className="auth-error">{error}</p> : null}
  </div>;
}
