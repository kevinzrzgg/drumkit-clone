"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import config from "@/lib/site-config.json";
import type { SiteConfig } from "@/lib/site-config";
const site = config as unknown as SiteConfig;
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");
const email = site.contactEmail;

function Brand() {
  const logo = site.brandLogo;
  return (
    <a className="dkc-brand" href="/" aria-label="Drumkit Clone home">
      {logo ? <img src={typeof logo === "string" ? logo : (logo as { src?: string }).src || ""} alt="" width="28" height="28" /> : <span className="dkc-mark" aria-hidden="true" />}
      <span>Drumkit Clone</span>
    </a>
  );
}

// Sign-in is off while the site launches free first; <AccountArea /> returns here when it is turned on.
export function SiteHeader(_props: { config?: SiteConfig; currentPath?: string } = {}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const here = _props.currentPath ?? path ?? "";
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const links = site.nav.filter((n) => n.href !== "/");
  return (
    <header className="dkc-header">
      <div className="dkc-header-in">
        <Brand />
        <nav className="dkc-nav" aria-label="Main">
          {links.map((n) => (
            <a key={n.href} href={n.href} aria-current={here === n.href ? "page" : undefined}>{n.label}</a>
          ))}
        </nav>
        <div className="dkc-header-end">
          <button type="button" className="dkc-menu-btn" aria-expanded={open} aria-controls="dkc-menu" aria-label={open ? ui.closeLabel : ui.menuLabel} onClick={() => setOpen((o) => !o)}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{open ? <path d="M5 5l10 10M15 5L5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}</svg>
          </button>
        </div>
      </div>
      <div id="dkc-menu" className="dkc-menu" data-open={open ? "" : undefined} hidden={!open}>
        <nav aria-label="Phone">
          {links.map((n) => (
            <a key={n.href} href={n.href} aria-current={here === n.href ? "page" : undefined} onClick={() => setOpen(false)}>{n.label}</a>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const groups = site.footerGroups || [];
  const note = site.footerNote;
  return (
    <footer className="dkc-footer">
      <div className="dkc-footer-in">
        {groups.map((g) => (
          <div key={g.title} className="dkc-footer-group">
            <h2>{g.title}</h2>
            <ul>{g.links.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul>
          </div>
        ))}
        <div className="dkc-footer-group dkc-footer-contact">
          <h2>{ui.footerContact}</h2>
          {email ? <p><a href={`mailto:${email}`}>{email}</a></p> : null}
          <a href="/contact/">{ui.footerContact}</a>
        </div>
      </div>
      <div className="dkc-footer-small"><div>
        {note ? <p>{note}</p> : null}
        <p>© {new Date().getFullYear()} Drumkit Clone · <a href="https://shipsite.ai" rel="noopener">Made with ShipSite</a></p></div>
      </div>
    </footer>
  );
}
