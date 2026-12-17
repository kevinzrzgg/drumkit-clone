"use client";

import { useState, type FormEvent } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");

const KINDS = [
  ["result", ui.contactKindResult],
  ["feature", ui.contactKindFeature],
  ["billing", ui.contactKindBilling],
  ["privacy", ui.contactKindPrivacy],
] as const;

export function ContactForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"idle" | "working" | "success" | "error">("idle");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) { setStatus(ui.contactInvalid); return; }
    const data = new FormData(form);
    setBusy(true);
    setState("working");
    setStatus(ui.contactSending);
    try {
      const res = await fetch("/api/_site/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(data)) });
      const body = await res.json().catch(() => ({})) as { ok?: boolean; error?: string };
      if (res.ok && body.ok) { setState("success"); setStatus(ui.contactSent); form.reset(); }
      else { setState("error"); setStatus(body.error === "invalid" ? ui.contactInvalid : ui.contactFailed); }
    } catch {
      setState("error");
      setStatus(ui.contactFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="dkc-contactform" data-capability="contact-message" data-operation="send" data-state={state}>
      <form className="dkc-form" data-shipsite-contact onSubmit={submit}>
        <div className="dkc-field">
          <label htmlFor="kind">{ui.contactKind}</label>
          <select id="kind" name="kind" required defaultValue="result">
            {KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="dkc-field">
          <label htmlFor="name">{ui.contactName}</label>
          <input id="name" name="name" type="text" required placeholder={ui.contactNamePlace} autoComplete="name" maxLength={120} />
        </div>
        <div className="dkc-field">
          <label htmlFor="email">{ui.contactEmail}</label>
          <input id="email" name="email" type="email" required placeholder="you@example.com" autoComplete="email" maxLength={200} />
        </div>
        <div className="dkc-field">
          <label htmlFor="message">{ui.contactMessage}</label>
          <textarea id="message" name="message" rows={7} required minLength={10} maxLength={5000} placeholder={ui.contactMessagePlace} />
        </div>
        <button className="dkc-send" type="submit" aria-busy={busy}>{busy ? ui.contactSending : ui.contactSend}</button>
        <p className="dkc-form-status" data-shipsite-status role="status" aria-live="polite">{status}</p>
      </form>
    </div>
  );
}
