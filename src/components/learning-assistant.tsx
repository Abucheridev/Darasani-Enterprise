"use client";

import { FormEvent, ReactNode, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };

function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).filter(Boolean).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index} style={{ background: "#f1f4f7", borderRadius: 4, padding: "1px 4px" }}>{part.slice(1, -1)}</code>;
    return part;
  });
}

function FormattedAnswer({ content }: { content: string }) {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) { index += 1; continue; }

    const heading = line.match(/^#{1,4}\s+(.+)$/);
    if (heading) {
      blocks.push(<h4 key={index} style={{ margin: "10px 0 2px", fontSize: 14, lineHeight: 1.4, color: "#172b4d" }}>{renderInline(heading[1])}</h4>);
      index += 1;
      continue;
    }

    if (/^([-*_])\1{2,}$/.test(line)) {
      blocks.push(<hr key={index} style={{ border: 0, borderTop: "1px solid #e7edf3", margin: "8px 0" }} />);
      index += 1;
      continue;
    }

    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      const isOrdered = Boolean(ordered);
      const items: string[] = [];
      while (index < lines.length) {
        const match = lines[index].trim().match(isOrdered ? /^\d+[.)]\s+(.+)$/ : /^[-*+]\s+(.+)$/);
        if (!match) break;
        items.push(match[1]);
        index += 1;
      }
      const ListTag = isOrdered ? "ol" : "ul";
      blocks.push(<ListTag key={blocks.length} style={{ margin: "4px 0 8px", paddingLeft: 22, display: "grid", gap: 4 }}>{items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</ListTag>);
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !/^#{1,4}\s+/.test(lines[index].trim()) && !/^\s*[-*+]\s+/.test(lines[index]) && !/^\s*\d+[.)]\s+/.test(lines[index]) && !/^([-*_])\1{2,}$/.test(lines[index].trim())) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push(<p key={blocks.length} style={{ margin: "0 0 9px" }}>{renderInline(paragraph.join(" "))}</p>);
  }
  return <div style={{ display: "grid", gap: 3 }}>{blocks}</div>;
}

export default function LearningAssistant({ role }: { role: "school_admin" | "teacher" | "student" }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [grade, setGrade] = useState("Grade 6");
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isStudent = role === "student";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }].slice(-10);
    setMessages(next);
    setQuestion("");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/learning-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, grade, subject }),
        signal: AbortSignal.timeout(50000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The assistant could not respond.");
      const assistantMessage: Message = { role: "assistant", content: data.answer };
      setMessages([...next, assistantMessage].slice(-10));
    } catch (e) {
      setMessages(next);
      setError(e instanceof Error ? e.message : "The assistant could not respond.");
    } finally { setBusy(false); }
  }

  const suggestions = isStudent
    ? ["Explain fractions using a simple example.", "Give me five practice questions on photosynthesis.", "Help me understand how to solve linear equations."]
    : ["Prepare a 40-minute CBE lesson outline for my class.", "Suggest differentiated activities for mixed-ability learners.", "Create a short formative assessment with a marking guide."];

  return <section style={{ display: "grid", gap: 16, marginTop: 20, maxWidth: 850 }}>
    <div style={{ background: "#fff", border: "1px solid #e7edf3", borderRadius: 12, padding: 16 }}>
      <strong>{isStudent ? "Your learning companion" : "Teaching and learning support"}</strong>
      <p className="auth-muted" style={{ marginTop: 5 }}>{isStudent
        ? "Ask questions about your subjects. The assistant explains ideas and helps you practise."
        : "Prepare lessons, create learning activities, develop assessments and explore teaching strategies."}</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
        <label style={{ display: "grid", gap: 5, fontSize: 11, color: "#526178" }}>Grade
          <select value={grade} onChange={e => setGrade(e.target.value)} style={{ border: "1px solid #dce4eb", borderRadius: 8, padding: 9, background: "#fff" }}>
            {Array.from({ length: 9 }, (_, i) => "Grade " + (i + 4)).map(item => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label style={{ display: "grid", gap: 5, fontSize: 11, color: "#526178", flex: 1, minWidth: 180 }}>Learning area / subject
          <input value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Mathematics, Integrated Science" style={{ border: "1px solid #dce4eb", borderRadius: 8, padding: 9, width: "100%" }} maxLength={100} />
        </label>
      </div>
    </div>

    {!messages.length ? <div style={{ background: "#fff", border: "1px solid #e7edf3", borderRadius: 12, padding: 16 }}>
      <strong>Try asking</strong>
      <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
        {suggestions.map(item => <button type="button" key={item} onClick={() => setQuestion(item)} style={{ textAlign: "left", background: "#f7f9fb", border: "1px solid #e7edf3", borderRadius: 9, padding: 12, color: "#172b4d", cursor: "pointer", fontSize: 12 }}>{item}</button>)}
      </div>
    </div> : null}

    <div aria-live="polite" style={{ display: "grid", gap: 10 }}>
      {messages.map((message, index) => <article key={index} style={{
        justifySelf: message.role === "user" ? "end" : "stretch",
        maxWidth: message.role === "user" ? "88%" : "100%",
        background: message.role === "user" ? "#e8f3ef" : "#fff",
        border: "1px solid " + (message.role === "user" ? "#cce3d9" : "#e7edf3"),
        borderRadius: 12, padding: 14, whiteSpace: "pre-wrap", fontSize: 13, lineHeight: 1.65,
      }}>
        <strong style={{ display: "block", fontSize: 10, color: "#66758c", marginBottom: 6 }}>{message.role === "user" ? "You" : "Darasani AI"}</strong>
        {message.role === "assistant" ? <FormattedAnswer content={message.content} /> : message.content}
      </article>)}
      {busy ? <div style={{ color: "#66758c", fontSize: 12, padding: 8 }}>Darasani AI is preparing a response…</div> : null}
    </div>
    {error ? <p role="alert" className="form-error">{error}</p> : null}
    <form onSubmit={submit} style={{ background: "#fff", border: "1px solid #dce4eb", borderRadius: 12, padding: 12, display: "grid", gap: 10 }}>
      <label htmlFor="darasani-ai-question" style={{ fontSize: 11, color: "#526178", fontWeight: 700 }}>Your question</label>
      <textarea id="darasani-ai-question" value={question} onChange={e => setQuestion(e.target.value)} placeholder={isStudent ? "What would you like help understanding?" : "What would you like to prepare or explore?"} rows={3} maxLength={4000} required style={{ width: "100%", resize: "vertical", border: "1px solid #e7edf3", borderRadius: 8, padding: 11, font: "inherit", fontSize: 13 }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <span style={{ color: "#8a96a5", fontSize: 10 }}>Your message is sent to Google Gemini to generate a reply. Do not include passwords or confidential learner details. Chat history stays in this browser session and is not saved to learner records.</span>
        <button className="primary-button" disabled={busy || !question.trim()}>{busy ? "Thinking…" : "Ask Darasani AI"}</button>
      </div>
    </form>
    <p className="auth-muted">AI-generated material can contain mistakes. Teachers should verify curriculum alignment and review all generated learning materials before use.</p>
  </section>;
}
