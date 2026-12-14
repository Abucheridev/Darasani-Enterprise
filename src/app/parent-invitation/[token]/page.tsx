"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import PasswordInput from "@/components/password-input";

type Invitation = { email: string; guardianName: string; schoolName: string; expiresAt: string };

export default function ParentInvitationPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params.token;
  const [invite, setInvite] = useState<Invitation | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [signedInEmail, setSignedInEmail] = useState("");

  useEffect(() => {
    fetch("/api/parent-invitations/" + encodeURIComponent(token))
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Invitation unavailable.");
        setInvite(data);
        const session = await authClient.getSession();
        const currentEmail = session.data?.user?.email?.toLowerCase() || "";
        if (currentEmail) {
          setSignedInEmail(currentEmail);
          if (currentEmail === data.email.toLowerCase()) setMode("signin");
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Invitation unavailable."));
  }, [token]);

  async function switchToInvitedAccount() {
    await authClient.signOut();
    setSignedInEmail("");
    setMode("signup");
    setPassword("");
    setConfirm("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (password.length < 10) { setError("Use a password with at least 10 characters."); return; }
    if (mode === "signup" && password !== confirm) { setError("The passwords do not match."); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const result = await authClient.signUp.email({
          name: invite?.guardianName || "Parent / Guardian", email: invite!.email,
          password, callbackURL: "/parent-invitation/" + token,
        });
        if (result.error) throw new Error(result.error.message || "Could not create your account.");
      } else {
        const result = await authClient.signIn.email({ email: invite!.email, password, callbackURL: "/parent-invitation/" + token });
        if (result.error) throw new Error(result.error.message || "Sign-in failed.");
      }
      const response = await fetch("/api/parent-invitations/" + encodeURIComponent(token), { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not activate parent access.");
      router.replace("/parent"); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  }

  return <main className="auth-page"><div className="auth-layout"><header className="auth-topbar"><Link className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></Link><Link className="auth-home-link" href="/">Back to website</Link></header><section className="auth-form-panel" style={{ maxWidth: 520, margin: "48px auto" }}><div className="auth-form-heading"><h1>Activate parent access</h1><p>Set up secure access to your child's school information.</p></div>{invite ? <><p><strong>{invite.guardianName}</strong><br />{invite.schoolName}<br />{invite.email}</p>{signedInEmail && signedInEmail !== invite.email.toLowerCase() && <div className="auth-invite-notice"><strong>This browser is signed in as {signedInEmail}.</strong><p>{invite.guardianName}'s invitation is for {invite.email}. Sign out of the current account before creating or activating the invited parent account.</p><button type="button" className="auth-invite-action" onClick={switchToInvitedAccount}>Sign out and continue as invited parent</button></div>}{(!signedInEmail || signedInEmail === invite.email.toLowerCase()) && <form className="auth-form" onSubmit={submit}><label>{mode === "signin" ? "Your account password" : "Create a password"}<PasswordInput minLength={10} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 10 characters" /></label>{mode === "signup" && <label>Confirm password<PasswordInput minLength={10} maxLength={128} required value={confirm} onChange={e => setConfirm(e.target.value)} /></label>}{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button" disabled={busy}>{busy ? "Activating…" : mode === "signin" ? "Sign in & activate access" : "Create account & activate access"}</button><p className="auth-switch">{mode === "signup" ? "Already have an account?" : "New to Darasani?"}<button type="button" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); }}>{mode === "signup" ? "Sign in" : "Create account"}</button></p></form>}</> : <p className="form-error" role="alert">{error || "Checking invitation…"}</p>}</section></div></main>;
}
