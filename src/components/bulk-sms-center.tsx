"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

type Campaign = {
  id: string; title: string; message: string; audience: string; targetRole: string | null;
  status: string; recipientCount: number; createdAt: string;
};
type Preview = {
  selectedCount: number; recipientCount: number; missingPhoneCount: number;
  invalidPhoneCount: number; duplicateCount: number;
  sample: { name: string; phone: string; role: string }[];
};

function measureSms(message: string) {
  const basic = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
  const extended = "^{}\\[~]|€";
  let gsmUnits = 0;
  let isGsm = true;
  for (const char of message) {
    if (basic.includes(char)) gsmUnits += 1;
    else if (extended.includes(char)) gsmUnits += 2;
    else { isGsm = false; break; }
  }
  const units = isGsm ? gsmUnits : message.length;
  const singleLimit = isGsm ? 160 : 70;
  const multipartLimit = isGsm ? 153 : 67;
  const segments = !message ? 0 : units <= singleLimit ? 1 : Math.ceil(units / multipartLimit);
  return { encoding: isGsm ? "GSM-7" : "Unicode", units, segments, limit: segments > 1 ? multipartLimit : singleLimit };
}

export default function BulkSmsCenter({ schoolName }: { schoolName: string }) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState("all");
  const [targetRole, setTargetRole] = useState("parent");
  const [rate, setRate] = useState("0.20");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const sms = useMemo(() => measureSms(message), [message]);
  const estimatedCost = preview ? preview.recipientCount * sms.segments * Math.max(0, Number(rate) || 0) : 0;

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

  function invalidatePreview() { setPreview(null); setNotice(""); }

  async function createPreview() {
    setPreviewBusy(true); setError(""); setNotice(""); setPreview(null);
    try {
      const response = await fetch("/api/sms-campaigns", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", message, audience, targetRole }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Recipient preview could not be prepared.");
      setPreview(data.preview);
    } catch (e) { setError(e instanceof Error ? e.message : "Recipient preview could not be prepared."); }
    finally { setPreviewBusy(false); }
  }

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
      setTitle(""); setMessage(""); setPreview(null);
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
      <strong>Free preparation mode — no SMS provider connected</strong>
      <p>You can prepare campaigns, validate Kenyan mobile numbers and estimate message segments. This workspace does not send messages, buy credits or contact an SMS provider.</p>
    </div>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {notice ? <p className="form-success" role="status">{notice}</p> : null}
    <section className="communications-compose" style={{ marginTop: 18 }}>
      <div className="panel-heading"><span className="eyebrow">New campaign</span><h2>Compose bulk SMS</h2><p>Choose an audience and preview the actual eligible recipients before saving a draft. Only active school records are considered.</p></div>
      <form className="admin-form-panel communications-form" onSubmit={saveDraft}>
        <label>Campaign name<input required maxLength={140} value={title} onChange={e => { setTitle(e.target.value); invalidatePreview(); }} placeholder="e.g. Parent meeting reminder" /></label>
        <label>SMS message<textarea required maxLength={1000} rows={5} value={message} onChange={e => { setMessage(e.target.value); invalidatePreview(); }} placeholder="Write your message..." /></label>
        <div className="workspace-notice">
          <strong>Message analysis</strong>
          <p>{message.length}/1,000 characters · {sms.encoding} encoding · {sms.units} message units · {sms.segments} SMS segment{sms.segments === 1 ? "" : "s"} per recipient</p>
          <p className="form-hint">Standard limits: 160 GSM-7 or 70 Unicode units for one SMS; longer messages are split into concatenated segments.</p>
        </div>
        <label>Recipients<select value={audience} onChange={e => { setAudience(e.target.value); invalidatePreview(); }}><option value="all">All active school accounts and contact records</option><option value="role">Specific role</option></select></label>
        {audience === "role" ? <label>School role<select value={targetRole} onChange={e => { setTargetRole(e.target.value); invalidatePreview(); }}><option value="parent">Parents / guardians</option><option value="teacher">Teachers</option><option value="student">Students</option><option value="school_admin">School administrators</option></select></label> : null}
        <label>Planning rate per SMS segment (KSh)<input type="number" min="0" max="10" step="0.01" value={rate} onChange={e => setRate(e.target.value)} /></label>
        <p className="form-hint">KSh 0.20 is only an editable planning assumption based on an advertised provider rate. It is not a quote, payment or provider connection.</p>
        <button type="button" className="secondary-button" disabled={previewBusy || !message.trim()} onClick={createPreview}>{previewBusy ? "Preparing preview…" : "Preview recipients and estimated cost"}</button>
        {preview ? <div className="workspace-notice" role="status">
          <strong>Recipient validation results</strong>
          <p>{preview.recipientCount} unique valid Kenyan mobile number{preview.recipientCount === 1 ? "" : "s"} from {preview.selectedCount} selected records.</p>
          <p>{preview.missingPhoneCount} missing phone · {preview.invalidPhoneCount} invalid number · {preview.duplicateCount} duplicate number{preview.duplicateCount === 1 ? "" : "s"} removed.</p>
          <p><strong>Estimated message volume:</strong> {preview.recipientCount * sms.segments} SMS segments.</p>
          <p><strong>Illustrative cost:</strong> KSh {estimatedCost.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          {preview.sample.length ? <div><strong>Sample recipients (numbers masked)</strong><ul>{preview.sample.map((item, index) => <li key={index}>{item.name} · {item.phone} · {item.role.replace("_", " ")}</li>)}</ul></div> : null}
          <p className="form-hint">This is a fresh preview only. The server rechecks recipients when the draft is saved. No messages are sent.</p>
        </div> : null}
        <button className="primary-button" disabled={busy || !preview || !title.trim() || !message.trim() || preview.recipientCount === 0}>{busy ? "Saving draft…" : "Save campaign draft"}</button>
        <p className="form-hint">Before any future sending, schools must verify recipient consent and comply with applicable messaging and privacy requirements.</p>
      </form>
    </section>
    <section className="communications-list" style={{ marginTop: 22 }}>
      <div className="panel-heading"><span className="eyebrow">Campaign history</span><h2>Saved campaigns</h2><p>Drafts are school-scoped and retain a snapshot of normalized Kenyan recipient numbers.</p></div>
      {loading ? <p className="auth-muted">Loading campaigns…</p> : campaigns.length ? campaigns.map(item => <article className="communication-card" key={item.id}>
        <div className="communication-card-heading"><div><strong>{item.title}</strong><small>{item.audience === "all" ? "Whole school" : "Role: " + (item.targetRole || "").replace("_", " ")} · {new Date(item.createdAt).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</small></div><span className="communication-read-count">{item.status} · {item.recipientCount} recipients</span></div>
        <p>{item.message}</p>
      </article>) : <p className="empty-state">No SMS campaigns have been created yet.</p>}
    </section>
  </div>;
}
