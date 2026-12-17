// The site's own API: contact messages, anonymous session events and honest
// answers for the sign-in and payment routes while their keys are not bound.
const html = (status, title, line) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="robots" content="noindex"><style>body{font:17px/1.5 system-ui,sans-serif;background:#f3cd2e;color:#17150f;margin:0;padding:12vh 20px;text-align:center}h1{font-size:28px;margin:0 0 12px}a{color:#17150f;font-weight:700}</style></head><body><h1>${title}</h1><p>${line}</p><p><a href="/">Back to Drumkit Clone</a></p></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } },
  );

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

const notOpen = (title, line) => html(503, title, line);

export async function handleSiteApi(request, env, ctx, pathname) {
  const method = request.method;

  if (pathname === "/api/_site/contact") {
    if (method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });
    let body;
    try {
      body = await request.json();
    } catch {
      return json(400, { ok: false, error: "invalid_json" });
    }
    const message = String(body?.message ?? "").trim();
    const email = String(body?.email ?? "").trim();
    const name = String(body?.name ?? "").trim().slice(0, 120);
    if (message.length < 10) return json(400, { ok: false, error: "message_too_short" });
    if (message.length > 20000) return json(400, { ok: false, error: "message_too_long" });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { ok: false, error: "email_invalid" });
    if (!env.DB) return json(503, { ok: false, error: "store_unavailable" });
    try {
      const page = String(body?.page ?? "/contact/").slice(0, 200);
      const createdAt = Date.now();
      const id = "msg_" + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
      const payload = JSON.stringify({ name, email, message });
      await env.DB.batch([
        env.DB.prepare("INSERT INTO contact_messages (email, name, message, page, created_at) VALUES (?, ?, ?, ?, ?)")
          .bind(email, name, message, page, createdAt),
        env.DB.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)")
          .bind(id, page, payload, createdAt),
      ]);
    } catch {
      return json(503, { ok: false, error: "store_failed" });
    }
    return json(200, { ok: true, stored: true });
  }

  if (pathname === "/api/_site/events") {
    if (method !== "POST") return json(405, { ok: false });
    try {
      const body = await request.json();
      if (!body || typeof body.name !== "string") return json(400, { ok: false });
      // Aggregate mode: no sid, attempt id or checkout reference is kept.
      if (env.DB) {
        const props = { ...((body.props && typeof body.props === "object") ? body.props : {}) };
        for (const k of ["sid", "attempt_id", "checkout", "checkout_id", "session_id"]) delete props[k];
        ctx?.waitUntil?.(
          env.DB.prepare("INSERT INTO shipsite_events (name, path, props, created_at) VALUES (?, ?, ?, ?)")
            .bind(body.name.slice(0, 80), String(body.path ?? "").slice(0, 200), JSON.stringify(props), Date.now())
            .run().catch(() => {}),
        );
      }
      return new Response(null, { status: 204 });
    } catch {
      return json(400, { ok: false });
    }
  }

  if (pathname === "/api/auth/config") {
    return json(200, { ready: false, providers: [], reason: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? "" : "not_configured" });
  }
  if (pathname === "/api/auth/me") return json(200, { signedIn: false });
  if (pathname === "/api/auth/logout") return json(200, { ok: true, signedIn: false });
  if (pathname === "/api/auth/google/start" || pathname === "/api/auth/google/callback") {
    return notOpen("Sign-in is not open yet", "Accounts are not connected on this site yet. Write to us from the contact page and we will help.");
  }

  if (pathname === "/api/pay/status") return json(200, { keysBound: false, mode: "test", project: env.SHIPSITE_PROJECT_ID ?? null, products: [] });
  if (pathname === "/api/pay/plan") return json(200, { plan: "free", tier: "free", requiresBilling: false, publicSalesAllowed: false });
  const payNames = ["/api/pay/checkout", "/api/pay/return", "/api/pay/webhook", "/api/pay/portal"];
  if (payNames.includes(pathname)) {
    if (pathname === "/api/pay/webhook") return json(503, { ok: false, error: "payments_not_configured" });
    return notOpen("Sales are paused", "This site is not selling plans right now. The drum kit tool on the home page is free to use.");
  }
  if (pathname === "/api/cloud/song" || pathname.startsWith("/api/cloud/song/")) {
    return notOpen("Cloud songs are not open yet", "Sign in is not connected on this site yet, so nothing is stored in the cloud. Your loop stays on your device.");
  }
  if (pathname === "/indexnow-key.txt") {
    return new Response(env.INDEXNOW_KEY ? `${env.INDEXNOW_KEY}\n` : "not configured\n", { status: env.INDEXNOW_KEY ? 200 : 404, headers: { "Content-Type": "text/plain" } });
  }
  return null;
}
