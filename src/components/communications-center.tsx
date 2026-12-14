"use client";

import { useEffect, useState, type FormEvent } from "react";
import PushNotifications from "@/components/push-notifications";

type SchoolClass = { id: string; name: string; stream: string | null; grade: string; year: string };
type Announcement = {
  id: string; title: string; body: string; audience: string; targetRole: string | null;
  targetClassId: string | null; publishedAt: string; recipients: number; read: number;
};
type Notification = {
  id: string; title: string; body: string; category: string; link: string | null;
  readAt: string | null; createdAt: string;
};
type ApiData = { error?: string; announcements?: Announcement[]; classes?: SchoolClass[]; notifications?: Notification[] };

export default function CommunicationsCenter({ schoolName, admin = false }: { schoolName: string; admin?: boolean }) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState("all");
  const [targetRole, setTargetRole] = useState("teacher");
  const [targetClassId, setTargetClassId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/communications", { cache: "no-store", signal: AbortSignal.timeout(30000) });
      const data: ApiData = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load school communications.");
      setAnnouncements(data.announcements || []);
      setClasses(data.classes || []);
      setNotifications(data.notifications || []);
      if (!targetClassId && data.classes?.length) setTargetClassId(data.classes[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load school communications.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/communications", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish", title, body: message, audience, targetRole, targetClassId }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Announcement could not be published.");
      setTitle(""); setMessage("");
      setNotice("Announcement published to " + data.recipients + " active school account(s).");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Announcement could not be published.");
    } finally { setBusy(false); }
  }

  async function markRead(id: string) {
    setError("");
    try {
      const response = await fetch("/api/communications", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "read", id }), signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Notification could not be updated.");
      setNotifications(rows => rows.map(row => row.id === id ? { ...row, readAt: new Date().toISOString() } : row));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Notification could not be updated.");
    }
  }

  const audienceLabel = (item: Announcement) => item.audience === "all" ? "Whole school" :
    item.audience === "role" ? "Role: " + (item.targetRole || "—").replace("_", " ") :
    "Selected class";

  return <div className="communications-workspace">
    <div className="academic-topline">
      <div><strong>{schoolName}</strong><span>{admin ? "School announcements and delivery tracking" : "Your school notices and updates"}</span></div>
      <div className="academic-counts">{admin ? <span>{announcements.length} published</span> : <span>{notifications.filter(item => !item.readAt).length} unread</span>}</div>
    </div>
    <PushNotifications />
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {notice ? <p className="form-success" role="status">{notice}</p> : null}
    {admin ? <>
      <section className="communications-compose">
        <div className="panel-heading"><span className="eyebrow">School notice</span><h2>Publish an announcement</h2><p>Notices appear in the notification centre of the selected active school accounts.</p></div>
        <form className="admin-form-panel communications-form" onSubmit={publish}>
          <label>Announcement title<input required maxLength={180} value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Parent consultation day" /></label>
          <label>Message<textarea required maxLength={8000} rows={6} value={message} onChange={event => setMessage(event.target.value)} placeholder="Write the school announcement..." /></label>
          <label>Audience<select value={audience} onChange={event => setAudience(event.target.value)}>
            <option value="all">Entire school</option><option value="role">Specific role</option><option value="class">Specific class</option>
          </select></label>
          {audience === "role" ? <label>School role<select value={targetRole} onChange={event => setTargetRole(event.target.value)}>
            <option value="school_admin">School administrators</option><option value="teacher">Teachers</option><option value="student">Students</option><option value="parent">Parents / guardians</option>
          </select></label> : null}
          {audience === "class" ? <label>Class<select required value={targetClassId} onChange={event => setTargetClassId(event.target.value)}>
            <option value="">Choose class</option>{classes.map(item => <option key={item.id} value={item.id}>{item.grade} {item.name}{item.stream ? " · " + item.stream : ""} · {item.year}</option>)}
          </select></label> : null}
          <button className="primary-button" disabled={busy || !title.trim() || !message.trim() || (audience === "class" && !targetClassId)}>{busy ? "Publishing…" : "Publish announcement"}</button>
        </form>
      </section>
      <section className="communications-list">
        <div className="panel-heading"><span className="eyebrow">Published notices</span><h2>Announcement history</h2><p>Read counts update as recipients open their notification centre.</p></div>
        {loading ? <p className="auth-muted">Loading announcements…</p> : announcements.length ? announcements.map(item => <article className="communication-card" key={item.id}>
          <div className="communication-card-heading"><div><strong>{item.title}</strong><small>{audienceLabel(item)} · {new Date(item.publishedAt).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</small></div>
            <span className="communication-read-count">{item.read}/{item.recipients} read</span></div>
          <p>{item.body}</p>
        </article>) : <p className="empty-state">No announcements have been published yet.</p>}
      </section>
    </> : <>
      <section className="communications-list">
        <div className="panel-heading"><span className="eyebrow">Notification centre</span><h2>School announcements</h2><p>Important notices shared by your school appear here.</p></div>
        {loading ? <p className="auth-muted">Loading notifications…</p> : notifications.length ? notifications.map(item => <article className={"communication-card" + (item.readAt ? "" : " unread")} key={item.id}>
          <div className="communication-card-heading"><div><strong>{item.title}</strong><small>{new Date(item.createdAt).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</small></div>
            {item.readAt ? <span className="communication-read-count">Read</span> : <button type="button" className="text-action" onClick={() => markRead(item.id)}>Mark as read</button>}</div>
          <p>{item.body}</p>
        </article>) : <p className="empty-state">You have no school notifications yet.</p>}
      </section>
    </>}
  </div>;
}
