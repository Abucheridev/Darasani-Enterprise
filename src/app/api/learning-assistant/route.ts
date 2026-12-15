import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { schoolMemberships } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

type ChatMessage = { role: "user" | "assistant"; content: string };

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Sign in to use the Darasani AI Learning Assistant." }, { status: 401 });
  const [membership] = await getDb().select({ role: schoolMemberships.role })
    .from(schoolMemberships)
    .where(and(eq(schoolMemberships.userId, session.user.id), eq(schoolMemberships.status, "active")))
    .limit(1);
  if (!membership || !["school_admin", "teacher", "student"].includes(membership.role))
    return NextResponse.json({ error: "The AI Learning Assistant is available to school administrators, teachers and students." }, { status: 403 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({
    error: "The AI service is not connected yet. A school administrator must add GEMINI_API_KEY to the Darasani Render environment before the assistant can answer questions.",
    code: "AI_NOT_CONFIGURED",
  }, { status: 503 });

  let body: { messages?: unknown; grade?: unknown; subject?: unknown; mode?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 10)
    return NextResponse.json({ error: "Send a conversation with up to ten recent messages." }, { status: 400 });
  const messages: ChatMessage[] = [];
  for (const item of body.messages) {
    if (!item || typeof item !== "object") return NextResponse.json({ error: "Invalid message format." }, { status: 400 });
    const candidate = item as Record<string, unknown>;
    if (!["user", "assistant"].includes(String(candidate.role)) || typeof candidate.content !== "string" ||
      !candidate.content.trim() || candidate.content.length > 4000)
      return NextResponse.json({ error: "Each message must contain valid text of up to 4,000 characters." }, { status: 400 });
    messages.push({ role: candidate.role as ChatMessage["role"], content: candidate.content.trim() });
  }
  if (messages.reduce((total, message) => total + message.content.length, 0) > 12000)
    return NextResponse.json({ error: "Please keep the recent conversation under 12,000 characters." }, { status: 400 });
  if (messages[messages.length - 1].role !== "user")
    return NextResponse.json({ error: "The latest message must be a learner or teacher question." }, { status: 400 });

  const grade = typeof body.grade === "string" ? body.grade.slice(0, 24) : "not specified";
  const subject = typeof body.subject === "string" ? body.subject.trim().slice(0, 100) : "general learning";
  const mode = membership.role === "student" ? "student learning support" : "teacher and school instructional support";
  const systemPrompt = [
    "You are Darasani AI Learning Assistant, an educational support assistant for Kenyan schools.",
    "Support Kenya's Competency-Based Education (CBE) approach and Grades 4–12. Use clear, age-appropriate English unless the user asks for another language.",
    "Role context: " + mode + ". Grade context: " + grade + ". Learning area: " + (subject || "general learning") + ".",
    "For learners, explain concepts step by step, ask guiding questions, give worked examples and short practice questions. Help them understand rather than merely supplying answers to assessed work.",
    "For teachers, help prepare lesson ideas, differentiated activities, formative assessments, rubrics, revision materials and inclusive learning support. Distinguish suggestions from official curriculum requirements.",
    "Do not claim that generated content is an official KICD document or an official grade, assessment result or competency judgement. Encourage teachers to verify curriculum-specific requirements against current school and KICD materials.",
    "Do not request passwords, private contact details, medical records or other sensitive personal information. Do not infer or disclose private learner records.",
    "If a question is outside education or asks for unsafe, illegal or harmful instructions, respond briefly and redirect to safe educational help.",
    "Write in clean, natural, classroom-friendly prose. Avoid Markdown heading markers such as #, ## or ### entirely. Use a short bold heading only when it genuinely improves navigation; do not add a heading to every paragraph. Prefer well-developed paragraphs, with numbered steps only for sequences and bullet lists only for genuine groups of items. Leave a blank line between distinct sections. Avoid excessive bolding, repeated labels, decorative separators and unnecessary lists. For simple questions, answer directly in one or two clear paragraphs. For longer explanations, use at most a few meaningful sections. Keep worked examples, equations, practice questions and answer explanations clearly separated and easy to read. Be accurate, practical and concise. If uncertain, say so."
  ].join("\n");

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: messages.map(message => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        })),
        generationConfig: { temperature: 0.55, maxOutputTokens: 1400, topP: 0.9 },
      }),
      signal: AbortSignal.timeout(45000),
    });
    const result = await response.json();
    if (!response.ok) {
      console.error("[darasani-ai] Gemini request failed", { status: response.status, message: String(result?.error?.message || "Provider error").slice(0, 180) });
      return NextResponse.json({ error: "The AI provider could not complete the request. Please try again shortly." }, { status: 502 });
    }
    const answer = Array.isArray(result?.candidates?.[0]?.content?.parts)
      ? result.candidates[0].content.parts.map((part: { text?: string }) => part.text || "").join("").trim()
      : "";
    if (!answer) return NextResponse.json({ error: "The assistant returned an empty response. Please rephrase your question." }, { status: 502 });
    return NextResponse.json({ answer }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[darasani-ai] Request error", { message: error instanceof Error ? error.message.slice(0, 160) : "Unknown error" });
    return NextResponse.json({ error: "The AI assistant is temporarily unavailable. Please try again." }, { status: 503 });
  }
}
