"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "signup") {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          callbackURL: "/onboarding",
        });
        if (result.error) throw new Error(result.error.message || "Could not create your account.");
        router.push("/onboarding");
      } else {
        const result = await authClient.signIn.email({
          email: email.trim().toLowerCase(),
          password,
          callbackURL: "/dashboard",
        });
        if (result.error) throw new Error(result.error.message || "Email or password is incorrect.");
        router.push("/dashboard");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <div className="eyebrow">Secure school workspace</div>
        <h1>{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
        <p className="auth-muted">{mode === "signup" ? "Create the administrator account you will use to register your school." : "Sign in to continue to your school workspace."}</p>
        <form onSubmit={submit} className="auth-form">
          {mode === "signup" && <label>Full name<input autoComplete="name" required minLength={2} maxLength={160} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" /></label>}
          <label>Email address<input type="email" autoComplete="email" required maxLength={320} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@school.ac.ke" /></label>
          <label>Password<input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={10} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 10 characters" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create administrator account" : "Sign in"}</button>
        </form>
        <p className="auth-switch">{mode === "signup" ? "Already registered?" : "New to Darasani?"} <button type="button" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); }}>{mode === "signup" ? "Sign in" : "Create an account"}</button></p>
        <p className="auth-foot">School registration is subject to verification. Keep your password private.</p>
      </section>
    </main>
  );
}
