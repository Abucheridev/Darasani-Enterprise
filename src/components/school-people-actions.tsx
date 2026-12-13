"use client";

import { useEffect, useState } from "react";

type Person = { id: string; name: string; email: string | null; username?: string | null; type: "student" | "staff" | "guardian"; detail: string; linked: boolean; status?: string; canInvite?: boolean };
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

  const eligiblePeople = people.filter(person => {
    if (person.status === "inactive" || person.status === "withdrawn") return false;
    if (person.type === "student") return Boolean(person.username && /^[a-z0-9][a-z0-9._-]{2,31}$/i.test(person.username));
    if (person.type === "staff" && !person.canInvite) return false;
    return Boolean(person.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.email));
  });

  async function inviteAll() {
    if (!eligiblePeople.length) return;
    setBusy("bulk"); setError(""); setNotice("");
    const generated: Record<string, string> = {};
    const failures: string[] = [];
    for (const person of eligiblePeople) {
      try {
        const response = await fetch("/api/school-invitations", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ personType: person.type, personId: person.id }),
          signal: AbortSignal.timeout(30000),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Invitation failed.");
        generated[person.id] = data.invitationUrl;
      } catch (e) {
        failures.push(person.name + ": " + (e instanceof Error ? e.message : "Invitation failed."));
      }
    }
    setLinks(value => ({ ...value, ...generated }));
    await refreshInvitations();
    setBusy("");
    if (failures.length) {
      setError("Some invitations could not be generated: " + failures.join(" · "));
      setNotice("Generated " + Object.keys(generated).length + " invitation link(s).");
    } else {
      setNotice("Generated invitation links for all " + Object.keys(generated).length + " eligible people. Copy each link below and share it privately.");
    }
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
        <p>Generate or renew a secure access link for every eligible learner, teaching staff member and parent or guardian, including people who already have portal accounts.</p>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
          <button type="button" className="primary-button" disabled={!!busy || eligiblePeople.length === 0} onClick={inviteAll}>
            {busy === "bulk" ? "Generating invitations…" : "Generate or renew links for all eligible (" + eligiblePeople.length + ")"}
          </button>
          <span className="form-hint">{people.length} people listed · {people.filter(person => person.linked).length} portal accounts already linked</span>
        </div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {people.map(person => {
        const invitation = invitations.find(item => item.personType === person.type && item.personId === person.id);
        const pending = Boolean(invitation && !invitation.acceptedAt && !invitation.revokedAt && new Date(invitation.expiresAt).getTime() > Date.now());
        const status = person.linked ? (invitation && pending ? "Portal account linked · Access link ready" : "Portal account linked") : invitation?.acceptedAt ? "Invitation accepted" : invitation?.revokedAt ? "Invitation revoked" : invitation && pending ? "Invitation pending" : invitation ? "Invitation expired" : person.status || "Not invited";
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
              {person.canInvite !== false && <button type="button" className="secondary-button" disabled={!!busy || !eligiblePeople.some(item => item.id === person.id)} onClick={() => invite(person)}>{busy === person.id ? "Working…" : person.linked ? "Generate access link" : "Generate invite link"}</button>}
              {pending && invitation && <button type="button" className="secondary-button" disabled={!!busy} onClick={() => revoke(invitation.id)}>{busy === invitation.id ? "Revoking…" : "Revoke invite"}</button>}
              <button type="button" className="secondary-button" disabled={!!busy} onClick={() => remove(person)}>{busy === person.id ? "Working…" : "Remove"}</button>
            </div>
          </article>
        );
      })}
      <p className="form-hint">Student access links use the assigned username; teacher and parent links use email. New-account invitations and renewed access links expire after seven days and can be used once. Existing linked accounts must sign in with their current password; links do not reset passwords. Non-teaching staff do not yet have a separate portal role.</p>
    </section>
  );
}
