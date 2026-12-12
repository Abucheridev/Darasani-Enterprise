"use client";

import { useEffect, useState } from "react";

type Person = { id: string; name: string; email: string | null; username?: string | null; type: "student" | "staff" | "guardian"; detail: string; linked: boolean; status?: string };
type Invitation = { id: string; personType: string; personId: string; email: string | null; username: string | null; expiresAt: string; acceptedAt: string | null; revokedAt: string | null };

export default function SchoolPeopleActions({ people }: { people: Person[] }) {
  const [links, setLinks] = useState<Record<string, string>>({});
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refreshInvitations() {
    try {
      const response = await fetch("/api/school-invitations", { cache: "no-store" });
      const data = await response.json();
      if (response.ok) setInvitations(data.invitations || []);
    } catch { /* Keep the people directory usable if status refresh fails. */ }
  }
  useEffect(() => { void refreshInvitations(); }, []);

  async function invite(person: Person) {
    setBusy(person.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/school-invitations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personType: person.type, personId: person.id }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create invitation.");
      setLinks(value => ({ ...value, [person.id]: data.invitationUrl }));
      await refreshInvitations();
      setNotice("Invitation link generated for " + person.name + ". It expires in seven days and can be used once.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create invitation."); }
    finally { setBusy(""); }
  }

  async function revoke(invitationId: string) {
    setBusy(invitationId); setError(""); setNotice("");
    try {
      const response = await fetch("/api/school-invitations", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitationId }), signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not revoke invitation.");
      await refreshInvitations(); setNotice("Invitation revoked.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not revoke invitation."); }
    finally { setBusy(""); }
  }

  async function remove(person: Person) {
    if (!window.confirm("Remove " + person.name + " from this school? Their access will be suspended. Student academic history is retained.")) return;
    setBusy(person.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/people", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personType: person.type, personId: person.id }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not remove person.");
      setNotice(person.name + " was removed from the school."); window.location.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not remove person."); }
    finally { setBusy(""); }
  }

  return (
    <section className="admin-list-panel" style={{ marginTop: 28 }}>
      <div className="panel-heading">
        <span className="eyebrow">School access</span>
        <h2>Invitations & membership</h2>
        <p>Generate private sign-in links for learners using their usernames. Teachers and parents continue to use their email addresses.</p>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {people.map(person => {
        const invitation = invitations.find(item => item.personType === person.type && item.personId === person.id);
        const pending = Boolean(invitation && !invitation.acceptedAt && !invitation.revokedAt && new Date(invitation.expiresAt).getTime() > Date.now());
        const status = person.linked ? "Portal account linked" : invitation?.acceptedAt ? "Invitation accepted" : invitation?.revokedAt ? "Invitation revoked" : invitation && pending ? "Invitation pending" : invitation ? "Invitation expired" : person.status || "Not invited";
        return (
          <article className="people-list-item" key={person.type + "-" + person.id}>
            <div>
              <strong>{person.name}</strong>
              <span>{person.detail} · {person.type === "student" ? "Username: " + (person.username || "Not assigned") : person.email || "Email required"}</span>
              <small>{status}</small>
              {links[person.id] && <div className="workspace-notice" style={{ marginTop: 8 }}>
                <input readOnly value={links[person.id]} aria-label={"Invitation link for " + person.name} />
                <button type="button" className="secondary-button" onClick={() => navigator.clipboard.writeText(links[person.id]).then(() => setNotice("Invitation link copied. Share it privately."))}>Copy link</button>
              </div>}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {!person.linked && <button type="button" className="secondary-button" disabled={!!busy || (person.type === "student" ? !person.username : !person.email) || person.status === "inactive" || person.status === "withdrawn"} onClick={() => invite(person)}>{busy === person.id ? "Working…" : "Generate invite link"}</button>}
              {pending && invitation && <button type="button" className="secondary-button" disabled={!!busy} onClick={() => revoke(invitation.id)}>{busy === invitation.id ? "Revoking…" : "Revoke invite"}</button>}
              <button type="button" className="secondary-button" disabled={!!busy} onClick={() => remove(person)}>{busy === person.id ? "Working…" : "Remove"}</button>
            </div>
          </article>
        );
      })}
      <p className="form-hint">Student links are activated with the assigned username and a new password. Teacher and parent links use email. Links expire after seven days, are single-use, and can be revoked. Copy and share each link privately.</p>
    </section>
  );
}
