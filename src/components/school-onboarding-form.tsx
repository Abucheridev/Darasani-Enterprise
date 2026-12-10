"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

const gradeOptions = Array.from({ length: 9 }, (_, index) => index + 4);

export default function SchoolOnboardingForm({ userName }: { userName: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [county, setCounty] = useState("");
  const [schoolType, setSchoolType] = useState("private");
  const [grades, setGrades] = useState<number[]>([4, 5, 6, 7, 8, 9]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function toggleGrade(grade: number) {
    setGrades((current) => current.includes(grade)
      ? current.filter((item) => item !== grade)
      : [...current, grade].sort((a, b) => a - b));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/schools/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, county, schoolType, grades }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "School registration failed.");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card onboarding-card">
        <a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <div className="eyebrow">School onboarding</div>
        <h1>Register your school</h1>
        <p className="auth-muted">Welcome, {userName}. Add your institution details to create its private workspace.</p>
        <form onSubmit={submit} className="auth-form">
          <label>School name<input required minLength={2} maxLength={180} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Green Valley Academy" /></label>
          <div className="form-two">
            <label>County<input maxLength={80} value={county} onChange={(e) => setCounty(e.target.value)} placeholder="e.g. Nakuru" /></label>
            <label>School type<select value={schoolType} onChange={(e) => setSchoolType(e.target.value)}><option value="public">Public</option><option value="private">Private</option><option value="international">International</option><option value="other">Other</option></select></label>
          </div>
          <fieldset className="grade-picker"><legend>Grades offered</legend><p>Select the grades your school currently offers.</p><div className="grade-options">{gradeOptions.map((grade) => <label key={grade}><input type="checkbox" checked={grades.includes(grade)} onChange={() => toggleGrade(grade)} />Grade {grade}</label>)}</div></fieldset>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button" disabled={busy || grades.length === 0}>{busy ? "Registering school…" : "Create school workspace"}</button>
        </form>
        <button className="quiet-button" type="button" onClick={() => authClient.signOut().then(() => router.push("/sign-in"))}>Sign out</button>
      </section>
    </main>
  );
}
