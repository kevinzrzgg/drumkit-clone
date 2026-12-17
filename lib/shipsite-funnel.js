// The selling funnel's one delegate: reads the marks the site's components
// carry (data-shipsite-cta, data-shipsite-paywall) and reports them through
// lib/shipsite-events.ts, so no component keeps its own copy of the rules.
export const eventAliases = {
  cta_click: "cta_click",
  paywall_shown: "paywall_shown",
  price_view: "price_view",
  first_paid_use: "first_paid_use",
};

function marks(el) {
  const d = el.dataset || {};
  const p = {};
  for (const k of ["shipsiteMoment", "shipsiteOffer", "product", "shipsiteVariant", "experiment", "variant"]) {
    if (d[k] != null && d[k] !== "") p[k] = d[k];
  }
  if (el.closest("[data-experiment]")) {
    const x = el.closest("[data-experiment]");
    p.experiment = x.dataset.experiment;
    p.variant = x.dataset.variant || "";
  }
  return p;
}

export function installShipsiteFunnel(track, mayReport) {
  if (typeof document === "undefined") return () => {};
  const seen = new WeakSet();
  const onClick = (e) => {
    const el = e.target instanceof Element ? e.target.closest("[data-shipsite-cta]") : null;
    if (!el || !el.dataset.shipsiteCta) return;
    if (mayReport && !mayReport()) return;
    track("cta_click", marks(el));
  };
  const onShow = (el) => {
    if (seen.has(el) || !el.isConnected) return;
    seen.add(el);
    if (mayReport && !mayReport()) return;
    track("paywall_shown", marks(el));
  };
  let io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) onShow(en.target);
    });
  }
  const scan = () => {
    document.querySelectorAll("[data-shipsite-paywall]").forEach((el) => {
      if (io) io.observe(el);
      else onShow(el);
    });
  };
  document.addEventListener("click", onClick, true);
  scan();
  const mo = new MutationObserver(scan);
  mo.observe(document.documentElement, { childList: true, subtree: true });
  return () => {
    document.removeEventListener("click", onClick, true);
    mo.disconnect();
    if (io) io.disconnect();
  };
}
