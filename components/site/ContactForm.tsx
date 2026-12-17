"use client";

import { useState, type FormEvent } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");

export function ContactForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus(ui.contactSending);
    try {
      const res = await fetch("/api/_site/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(data)) });
      const body = await res.json().catch(() => ({})) as { ok?: boolean; error?: string };
      if (res.ok && body.ok) { setStatus(ui.contactSent); form.reset(); }
      else setStatus(body.error === "invalid" ? ui.contactInvalid : ui.contactFailed);
    } catch {
      setStatus(ui.contactFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="dkc-form" data-shipsite-contact onSubmit={submit} noValidate={false}>
      <div className="dkc-field">
        <label htmlFor="cf-name">{ui.contactName}</label>
        <input id="cf-name" name="name" type="text" autoComplete="name" maxLength={120} />
      </div>
      <div className="dkc-field">
        <label htmlFor="cf-email">{ui.contactEmail}</label>
        <input id="cf-email" name="email" type="email" autoComplete="email" required maxLength={200} />
      </div>
      <div className="dkc-field">
        <label htmlFor="cf-message">{ui.contactMessage}</label>
        <textarea id="cf-message" name="message" rows={7} required minLength={10} maxLength={5000} />
      </div>
      <button className="dkc-send" type="submit" aria-busy={busy}>{busy ? ui.contactSending : ui.contactSend}</button>
      <p className="dkc-form-status" data-shipsite-status role="status" aria-live="polite">{status}</p>
    </form>
  );
}
