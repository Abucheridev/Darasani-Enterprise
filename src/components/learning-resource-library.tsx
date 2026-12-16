"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

type Role = "student" | "teacher";
type Allocation = { classId: string; className: string; grade: string; subjectId: string; subject: string };
type Resource = {
  id: string; title: string; description: string | null; type: string; content: string | null; url: string | null;
  status: string; publishedAt: string | null; createdAt: string; className: string; grade: string; subject: string;
};
const types = [{ value: "note", label: "Lesson notes" }, { value: "revision", label: "Revision material" }, { value: "document", label: "Document link" }, { value: "video", label: "Video lesson" }, { value: "link", label: "Useful link" }];

export default function LearningResourceLibrary({ role }: { role: Role }) {
  const [resources, setResources] = useState<Resource[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("note");
  const [content, setContent] = useState("");
  const [url, setUrl] = useState("");
  const [publish, setPublish] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");

  async function load() {
    const response = await fetch("/api/learning-resources", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load learning resources.");
    setResources(data.resources || []);
    setAllocations(data.allocations || []);
    if (!classId && data.allocations?.length) setClassId(data.allocations[0].classId);
  }
  useEffect(() => { load().catch(e => setError(e.message)).finally(() => setLoading(false)); }, []);

  const classOptions = useMemo(() => [...new Map(allocations.map(a => [a.classId, a])).values()], [allocations]);
  const subjectOptions = allocations.filter(a => a.classId === classId);
  const visibleResources = resources.filter(r => filter === "all" || r.subjectId === filter);
  const subjects = [...new Map(resources.map(r => [r.subject, r.subject])).values()];

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/learning-resources", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId, subjectId, title, description, type, content, url, publish }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this resource.");
      setTitle(""); setDescription(""); setContent(""); setUrl("");
      await load();
      setNotice(data.status === "published" ? "Learning resource published to the selected class." : "Draft saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save this resource."); }
    finally { setBusy(false); }
  }

  return <div className="learning-resources-workspace">
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {notice ? <p className="form-success" role="status">{notice}</p> : null}
    {role === "teacher" ? <section className="admin-form-panel learning-resource-form">
      <div className="panel-heading"><span className="eyebrow">Share learning materials</span><h2>Publish a resource</h2><p>Share notes, revision material, and trusted learning links with learners in classes and subjects assigned to you.</p></div>
      {!allocations.length ? <p className="auth-muted">No teaching allocations are available. Ask your school administrator to assign your classes and subjects first.</p> : <form onSubmit={submit}>
        <label>Class<select required value={classId} onChange={e => { setClassId(e.target.value); setSubjectId(""); }}><option value="">Choose class</option>{classOptions.map(a => <option key={a.classId} value={a.classId}>{a.grade} · {a.className}</option>)}</select></label>
        <label>Subject<select required value={subjectId} onChange={e => setSubjectId(e.target.value)}><option value="">Choose subject</option>{subjectOptions.map(a => <option key={a.subjectId} value={a.subjectId}>{a.subject}</option>)}</select></label>
        <label>Resource title<input required maxLength={180} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Introduction to fractions" /></label>
        <label>Short description<input maxLength={1500} value={description} onChange={e => setDescription(e.target.value)} placeholder="What will learners gain from this resource?" /></label>
        <label>Resource type<select value={type} onChange={e => setType(e.target.value)}>{types.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
        <label>Learning notes or instructions<textarea maxLength={30000} rows={7} value={content} onChange={e => setContent(e.target.value)} placeholder="Write notes, revision guidance or instructions here. You may also add a secure resource link below." /></label>
        <label>Resource URL (optional)<input type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://..." /></label>
        <label className="learning-resource-publish"><input type="checkbox" checked={publish} onChange={e => setPublish(e.target.checked)} /> Publish immediately so learners can see it</label>
        <button className="primary-button" disabled={busy || !classId || !subjectId || !title.trim() || (!content.trim() && !url.trim())}>{busy ? "Saving…" : publish ? "Publish resource" : "Save draft"}</button>
      </form>}
    </section> : null}

    <section className="learning-resource-list">
      <div className="panel-heading"><span className="eyebrow">{role === "student" ? "My learning materials" : "Your published materials"}</span><h2>{role === "student" ? "Subject resources" : "Resource library"}</h2><p>{role === "student" ? "Resources published for your current class appear here. Open a note or follow a resource link to continue learning." : "Review the resources you have created for your allocated classes."}</p></div>
      {role === "student" && subjects.length > 1 ? <label className="learning-resource-filter">Filter by subject<select value={filter} onChange={e => setFilter(e.target.value === "all" ? "all" : resources.find(r => r.subject === e.target.value)?.subjectId || "all")}><option value="all">All subjects</option>{[...new Map(resources.map(r => [r.subjectId, r.subject])).entries()].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label> : null}
      {loading ? <p className="auth-muted">Loading learning resources…</p> : visibleResources.length ? <div className="learning-resource-grid">
        {visibleResources.map(resource => <article className="learning-resource-card" key={resource.id}>
          <div className="learning-resource-meta"><span>{resource.grade} · {resource.className}</span><span>{resource.type}</span></div>
          <h3>{resource.title}</h3>
          <p className="learning-resource-subject">{resource.subject}</p>
          {resource.description ? <p className="auth-muted">{resource.description}</p> : null}
          {resource.content ? <details className="learning-resource-content"><summary>Read learning material</summary><div>{resource.content}</div></details> : null}
          {resource.url ? <a className="inline-action" href={resource.url} target="_blank" rel="noopener noreferrer">Open learning resource ↗</a> : null}
          {role === "teacher" && resource.status === "draft" ? <span className="learning-resource-draft">Draft · not visible to learners</span> : null}
        </article>)}
      </div> : <div className="workspace-notice"><strong>{role === "student" ? "No learning resources published yet" : "No resources created yet"}</strong><p>{role === "student" ? "Your teachers will add subject notes, revision materials and useful learning links here." : "Create your first resource above. Published resources become visible to learners in the selected class."}</p></div>}
    </section>
  </div>;
}
