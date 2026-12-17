"use client";

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

/**
 * Loads the owner's analytics tags (lib/site-config.json, analyticsTags) on
 * the production build only. Renders nothing; each vendor's bootstrap is
 * ordinary code here, and only its loader script is appended to document.head.
 * The preview loads no tag. Shipsite keeps analyticsTags current.
 */
const MEASUREMENT_ID = /^[A-Za-z0-9_-]{4,64}$/;

function appendScript(src: string, attrs: Record<string, string> = {}): void {
  if (document.head.querySelector(`script[src="${src}"]`)) return;
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
  document.head.appendChild(script);
}

export function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;

    const ga4 = typeof tags.ga4 === "string" ? tags.ga4.trim() : "";
    if (ga4 && MEASUREMENT_ID.test(ga4)) {
      const w = window as unknown as { dataLayer: unknown[]; gtag: (...args: unknown[]) => void };
      w.dataLayer = w.dataLayer || [];
      w.gtag = function (...args: unknown[]) { w.dataLayer.push(args); };
      w.gtag("js", new Date());
      w.gtag("config", ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${ga4}`);
    }

    const clarity = typeof tags.clarity === "string" ? tags.clarity.trim() : "";
    if (clarity && MEASUREMENT_ID.test(clarity)) {
      const w = window as unknown as { clarity: ((...args: unknown[]) => void) & { q?: unknown[][] } };
      w.clarity =
        w.clarity ||
        function (...args: unknown[]) {
          (w.clarity.q = w.clarity.q || []).push(args);
        };
      appendScript(`https://www.clarity.ms/tag/${clarity}`);
    }

    const gtm = typeof tags.gtm === "string" ? tags.gtm.trim() : "";
    if (gtm && MEASUREMENT_ID.test(gtm)) {
      const w = window as unknown as { dataLayer: Record<string, unknown>[] };
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${gtm}`);
    }

    const cloudflare = typeof tags.cloudflare === "string" ? tags.cloudflare.trim() : "";
    if (cloudflare && MEASUREMENT_ID.test(cloudflare)) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", { "data-cf-beacon": JSON.stringify({ token: cloudflare }) });
    }

    const plausibleSrc = typeof tags.plausible?.src === "string" ? tags.plausible.src.trim() : "";
    if (plausibleSrc) {
      try {
        const url = new URL(plausibleSrc);
        if (url.protocol === "https:") appendScript(url.href, tags.plausible?.domain ? { "data-domain": tags.plausible.domain } : {});
      } catch {
        /* an unparseable address loads nothing */
      }
    }
  }, []);

  return null;
}
