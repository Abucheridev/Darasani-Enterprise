"use client";

import { useEffect, useState, type FormEvent } from "react";

type Campaign = {
  id: string; title: string; message: string; audience: string; targetRole: string | null;
  status: string; recipientCount: number; createdAt: string;
};

export default function BulkSmsCenter({ schoolName }: { schoolName: string }) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState("all");
  const [targetRole, setTargetRole] = useState("parent");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/sms-campaigns", { cache: "no-store", signal: AbortSignal.timeout(30000) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load SMS campaigns.");
      setCampaigns(data.campaigns || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load SMS campaigns."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/sms-campaigns", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, message, audience, targetRole }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Campaign could not be saved.");
      setTitle(""); setMessage("");
      setNotice(data.message + " " + data.recipients + " recipient(s) saved.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Campaign could not be saved."); }
    finally { setBusy(false); }
  }

  return <div className="communications-workspace">
    <div className="academic-topline">
      <div><strong>{schoolName}</strong><span>SMS campaign management</span></div>
      <div className="academic-counts"><span>{campaigns.length} campaigns</span></div>
    </div>
    <div className="workspace-notice" style={{ marginTop: 16 }}>
      <strong>SMS provider not connected</strong>
      <p>Campaigns can be prepared and recipients securely snapshotted, but no text messages will be sent until a provider account and credentials are configured. This prevents accidental or misleading delivery reports.</p>
    </div>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {notice ? <p className="form-success" role="status">{notice}</p> : null}
    <section className="communications-compose" style={{ marginTop: 18 }}>
      <div className="panel-heading"><span className="eyebrow">New campaign</span><h2>Compose bulk SMS</h2><p>Target all active school accounts or one school role. Only accounts with a saved phone number are included.</p></div>
      <form className="admin-form-panel communications-form" onSubmit={saveDraft}>
        <label>Campaign name<input required maxLength={140} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Parent meeting reminder" /></label>
        <label>SMS message<textarea required maxLength={1000} rows={5} value={message} onChange={e => setMessage(e.target.value)} placeholder="Write your message..." /></label>
        <p className="form-hint">{message.length}/1,000 characters. SMS segments and provider charges will be calculated when a provider is connected.</p>
        <label>Recipients<select value={audience} onChange={e => setAudience(e.target.value)}><option value="all">All active school accounts</option><option value="role">Specific role</option></select></label>
        {audience === "role" ? <label>School role<select value={targetRole} onChange={e => setTargetRole(e.target.value)}><option value="parent">Parents / guardians</option><option value="teacher">Teachers</option><option value="student">Students</option><option value="school_admin">School administrators</option></select></label> : null}
        <button className="primary-button" disabled={busy || !title.trim() || !message.trim()}>{busy ? "Saving draft…" : "Save SMS campaign draft"}</button>
      </form>
    </section>
    <section className="communications-list" style={{ marginTop: 22 }}>
      <div className="panel-heading"><span className="eyebrow">Campaign history</span><h2>Saved campaigns</h2><p>Drafts are school-scoped and retain a snapshot of their intended recipients.</p></div>
      {loading ? <p className="auth-muted">Loading campaigns…</p> : campaigns.length ? campaigns.map(item => <article className="communication-card" key={item.id}>
        <div className="communication-card-heading"><div><strong>{item.title}</strong><small>{item.audience === "all" ? "Whole school" : "Role: " + (item.targetRole || "").replace("_", " ")} · {new Date(item.createdAt).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</small></div><span className="communication-read-count">{item.status} · {item.recipientCount} recipients</span></div>
        <p>{item.message}</p>
      </article>) : <p className="empty-state">No SMS campaigns have been created yet.</p>}
    </section>
  </div>;
}
