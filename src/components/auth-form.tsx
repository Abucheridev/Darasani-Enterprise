"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpenCheck,
  BriefcaseBusiness,
  Building2,
  GraduationCap,
  School,
  UsersRound,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { studentLoginEmail } from "@/lib/student-identity";
import PasswordInput from "@/components/password-input";

const roles = [
  {
    id: "school_admin",
    title: "School Admin",
    description: "Register and manage your school",
    access: "Open registration",
    Icon: School,
  },
  {
    id: "teacher",
    title: "Teacher",
    description: "Manage classes, learners and assessments",
    access: "School-managed account",
    Icon: BookOpenCheck,
  },
  {
    id: "student",
    title: "Student",
    description: "Access learning resources and activities",
    access: "School invitation",
    Icon: GraduationCap,
  },
  {
    id: "parent",
    title: "Parent / Guardian",
    description: "Follow your child's attendance and progress",
    access: "School invitation",
    Icon: UsersRound,
  },
] as const;

type RoleId = (typeof roles)[number]["id"];
type AuthMode = "signin" | "signup";

export default function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signup");
  const [selectedRole, setSelectedRole] = useState<RoleId>("school_admin");
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedRoleInfo = roles.find((role) => role.id === selectedRole)!;
  const canSelfRegister = selectedRole === "school_admin";

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError("");
    setPassword("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const normalizedIdentifier = identifier.trim().toLowerCase();
    if (selectedRole === "student" && !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(normalizedIdentifier)) {
      setError("Enter the username provided by your school (3–32 letters, numbers, dots, underscores or hyphens).");
      return;
    }
    if (selectedRole !== "student" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedIdentifier)) {
      setError("Enter the email address linked to your account.");
      return;
    }
    const email = selectedRole === "student" ? studentLoginEmail(normalizedIdentifier) : normalizedIdentifier;

    setBusy(true);
    try {
      if (mode === "signup") {
        if (!canSelfRegister) {
          setError("This role requires an invitation from the relevant school or Darasani administrator.");
          return;
        }

        const result = await authClient.signUp.email({
          name: name.trim(),
          email,
          password,
          callbackURL: "/onboarding",
        });
        if (result.error) {
          throw new Error(result.error.message || "Could not create your account.");
        }
        router.push("/onboarding");
      } else {
        const result = await authClient.signIn.email({
          email,
          password,
          callbackURL: "/dashboard",
        });
        if (result.error) {
          throw new Error(result.error.message || "Email or password is incorrect.");
        }
        router.push(selectedRole === "student" ? "/student" : "/dashboard");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page auth-page-roles">
      <div className="auth-layout">
        <header className="auth-topbar">
          <Link className="auth-brand" href="/" aria-label="Darasani Enterprise home">
            <span className="brand-mark">D</span>
            <span><strong>Darasani</strong><small>ENTERPRISE</small></span>
          </Link>
          <Link className="auth-home-link" href="/">Back to website <span aria-hidden="true">↗</span></Link>
        </header>

        <div className="auth-intro">
          <div className="eyebrow">ONE CONNECTED SCHOOL COMMUNITY</div>
          <h1>Welcome to Darasani</h1>
          <p>Choose your role to access the right school workspace.</p>
        </div>

        <div className="auth-content-grid">
          <section className="auth-role-panel" aria-labelledby="role-heading">
            <div className="auth-panel-heading">
              <div>
                <h2 id="role-heading">Select your role</h2>
                <p>Select the role that best describes how you use Darasani.</p>
              </div>
              <span className="auth-role-count">04 roles</span>
            </div>

            <div className="auth-role-grid">
              {roles.map(({ id, title, description, access, Icon }) => (
                <button
                  className={`auth-role-card${selectedRole === id ? " is-selected" : ""}`}
                  type="button"
                  key={id}
                  onClick={() => {
                    setSelectedRole(id);
                    setError("");
                  }}
                  aria-pressed={selectedRole === id}
                >
                  <span className="auth-role-icon"><Icon size={20} strokeWidth={1.9} /></span>
                  <span className="auth-role-copy">
                    <strong>{title}</strong>
                    <small>{description}</small>
                    <em>{access}</em>
                  </span>
                  <span className="auth-role-radio" aria-hidden="true" />
                </button>
              ))}
            </div>
            <p className="auth-role-hint">
              Role selection is informational. Account permissions and workspace access are controlled by Darasani and the school.
            </p>
          </section>

          <section className="auth-form-panel" aria-label="Sign in or sign up">
            <div className="auth-welcome-mark"><span>✦</span></div>
            <div className="auth-form-heading">
              <h2>{mode === "signup" ? "Create your account" : "Welcome back"}</h2>
              <p>{mode === "signup"
                ? "Get started with Darasani Enterprise."
                : "Sign in to continue to your school workspace."}</p>
            </div>

            <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
              <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "active" : ""} onClick={() => changeMode("signin")}>Sign In</button>
              <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => changeMode("signup")}>Sign Up</button>
            </div>

            {mode === "signup" && !canSelfRegister ? (
              <div className="auth-invite-notice">
                <div className="auth-invite-icon"><selectedRoleInfo.Icon size={21} /></div>
                <div>
                  <strong>{selectedRoleInfo.title} access is managed</strong>
                  <p>This role is not open for public self-registration. Your school must provision the account before you can sign in. Some role-specific workspaces are still being developed.</p>
                </div>
                <button type="button" className="auth-invite-action" onClick={() => changeMode("signin")}>Go to Sign In <span aria-hidden="true">→</span></button>
              </div>
            ) : (
              <form onSubmit={submit} className="auth-form auth-form-new">
                {mode === "signup" && (
                  <label>
                    Full name
                    <input
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={160}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Enter your full name"
                    />
                  </label>
                )}
                <label>
                  {selectedRole === "student" ? "Student username" : "Email address"}
                  <input
                    type="text"
                    inputMode={selectedRole === "student" ? "text" : "email"}
                    autoComplete="username"
                    required
                    maxLength={320}
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    placeholder={selectedRole === "student" ? "Enter your school-issued username" : "Enter your email address"}
                  />
                  <small className="auth-field-hint">{selectedRole === "student" ? "Use the username given to you by your school." : "Use the email address linked to your account."}</small>
                </label>
                <label>
                  Password
                  <PasswordInput
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    required
                    minLength={10}
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={mode === "signup" ? "Create a password (10+ characters)" : "Enter your password"}
                  />
                </label>
                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="primary-button auth-submit" disabled={busy}>
                  {busy ? "Please wait…" : mode === "signup" ? "Continue to school registration" : "Sign In"}
                  {!busy && <span aria-hidden="true">→</span>}
                </button>
              </form>
            )}

            {error && mode === "signup" && !canSelfRegister && <p className="form-error auth-outside-error" role="alert">{error}</p>}
            <p className="auth-switch">
              {mode === "signup" ? "Already have an account?" : "Don't have an account?"}
              <button type="button" onClick={() => changeMode(mode === "signup" ? "signin" : "signup")}>
                {mode === "signup" ? "Sign in here" : "Sign up here"}
              </button>
            </p>
            <p className="auth-foot">Secure access for schools, educators, learners and families.</p>
          </section>
        </div>

        <footer className="auth-page-footer">© {new Date().getFullYear()} Darasani Enterprise. Empowering connected schools and better learning.</footer>
      </div>
    </main>
  );
}
