"use client";

import { useEffect, useState } from "react";

type Category = "announcement" | "assignment" | "attendance" | "result" | "feedback";
type PushSettings = { publicKey: string | null; configured: boolean; preferences: Partial<Record<Category, boolean>> };
const categories: { id: Category; label: string }[] = [
  { id: "announcement", label: "School announcements" },
  { id: "assignment", label: "New assignments and assessments" },
  { id: "attendance", label: "Attendance updates" },
  { id: "result", label: "Assessment and examination results" },
  { id: "feedback", label: "Teacher feedback" },
];
type Status = "loading" | "unsupported" | "ready" | "subscribed" | "error";

function decodeKey(value: string) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}

export default function PushNotifications() {
  const [status, setStatus] = useState<Status>("loading");
  const [settings, setSettings] = useState<PushSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [preferences, setPreferences] = useState<Partial<Record<Category, boolean>>>({});

  useEffect(() => {
    let active = true;
    async function load() {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        if (active) setStatus("unsupported");
        return;
      }
      try {
        const response = await fetch("/api/push", { cache: "no-store" });
        const data = await response.json() as PushSettings & { error?: string };
        if (!response.ok) throw new Error(data.error || "Push settings could not be loaded.");
        const registration = await navigator.serviceWorker.register("/sw.js");
        const subscription = await registration.pushManager.getSubscription();
        if (!active) return;
        setSettings(data); setPreferences(data.preferences || {});
        setStatus(subscription ? "subscribed" : "ready");
      } catch (error) {
        if (!active) return;
        setMessage(error instanceof Error ? error.message : "Push settings could not be loaded.");
        setStatus("error");
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function savePreference(category: Category, next: boolean) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/push", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preference", category, enabled: next }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Preference could not be saved.");
      setPreferences(current => ({ ...current, [category]: next })); setMessage(next ? "Notification preference enabled." : "Notification preference paused.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Preference could not be saved."); }
    finally { setBusy(false); }
  }

  async function enable() {
    if (!settings?.publicKey || !settings.configured) {
      setMessage("Phone notifications are not configured on the server yet."); return;
    }
    setBusy(true); setMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Notification permission was not granted. Check your browser or phone settings.");
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: decodeKey(settings.publicKey) as BufferSource,
      });
      const response = await fetch("/api/push", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "subscribe", subscription: subscription.toJSON() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "This device could not be connected.");
      setStatus("subscribed"); setMessage("Notifications are on. All school update categories are enabled by default.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Notifications could not be enabled."); }
    finally { setBusy(false); }
  }

  async function disable() {
    setBusy(true); setMessage("");
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch("/api/push", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "unsubscribe", endpoint: subscription.endpoint }),
        });
        if (!response.ok) throw new Error("The server could not remove this device.");
        await subscription.unsubscribe();
      }
      setStatus("ready"); setMessage("Phone notifications are off on this device. You can turn them on again at any time.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "This device could not be disconnected."); }
    finally { setBusy(false); }
  }

  return <section className="push-settings" aria-label="Phone notification settings">
    <div className="push-settings-copy"><strong>Phone pop-up notifications</strong><p>School notifications are enabled by default. Allow notifications on this device once, then switch off any category you do not want or turn off all phone notifications.</p></div>
    {status === "unsupported" ? <p className="form-hint">This browser does not support web push notifications. Try a supported browser on your phone.</p> :
      status === "loading" ? <p className="form-hint">Checking this device…</p> :
      status === "error" ? <p className="form-error" role="alert">{message || "Notification settings could not be loaded."}</p> :
      !settings?.configured ? <p className="form-hint">Phone notifications are not configured on the server yet.</p> :
      <div className="push-settings-actions">
        {status === "subscribed" ? <button type="button" className="secondary-button" disabled={busy} onClick={disable}>{busy ? "Updating…" : "Turn off phone notifications"}</button> :
          <button type="button" className="primary-button" disabled={busy} onClick={enable}>{busy ? "Connecting…" : "Turn on phone notifications"}</button>}
        {status === "subscribed" ? <div className="push-preferences-list">{categories.map(category => <label className="push-preference" key={category.id}>
          <input type="checkbox" checked={preferences[category.id] ?? true} disabled={busy} onChange={event => void savePreference(category.id, event.target.checked)} /> {category.label}
        </label>)}</div> : null}
      </div>}
    {message && status !== "error" ? <p className="form-hint" role="status">{message}</p> : null}
  </section>;
}