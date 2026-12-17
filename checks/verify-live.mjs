// Drumkit Clone: real-use pass on the deployed site. SHIPSITE_URL, SHIPSITE_BROWSER.
import { chromium, webkit } from 'playwright';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';

const SITE = process.env.SHIPSITE_URL?.replace(/\/$/, '');
const BROWSER = process.env.SHIPSITE_BROWSER === 'webkit' ? 'webkit' : 'chromium';
if (!SITE) { console.error('SHIPSITE_URL missing'); process.exit(1); }
mkdirSync('.cache/vl', { recursive: true });
const problems = [];
const fail = (m) => problems.push(m);
const num = (s) => Number(String(s).match(/-?\d+(\.\d+)?/)?.[0]);

// A real visitor-sized input: a 30 s, 44.1 kHz stereo WAV drum loop with a kick, snare and hats.
function makeWav() {
  const rate = 44100, bars = 16, bps = 120 / 60, beat = 1 / bps;
  const len = Math.round(rate * (bars * 4 * beat));
  const L = new Float32Array(len), R = new Float32Array(len);
  const add = (t, f, a, dur, ch) => { const s = Math.round(t * rate); for (let i = 0; i < dur * rate; i++) { const k = s + i; if (k >= len) break; const e = Math.exp(-i / (rate * dur * 0.35)); const v = Math.sin(2 * Math.PI * (f - i * 0.02) * i / rate) * a * e; if (ch !== 1) L[k] += v; if (ch !== 0) R[k] += v; } };
  const noise = (t, a, dur, ch, hp) => { const s = Math.round(t * rate); let p = 0; for (let i = 0; i < dur * rate; i++) { const k = s + i; if (k >= len) break; const w = Math.random() * 2 - 1; p = hp ? w - p : w; const e = Math.exp(-i / (rate * dur * 0.3)); const v = p * a * e; if (ch !== 1) L[k] += v; if (ch !== 0) R[k] += v; } };
  for (let b = 0; b < bars * 4; b++) {
    const t = b * beat;
    add(t, b % 2 ? 150 : 55, 0.9, 0.35, 0);
    if (b % 2 === 1) noise(t, 0.8, 0.18, 1), add(t, 190, 0.5, 0.1, 1);
    noise(t + beat / 2, 0.35, 0.05, 0, true);
    if (b % 4 === 3) noise(t + beat * 0.75, 0.4, 0.08, 1, true);
  }
  const buf = Buffer.alloc(44 + len * 4); const w = (o, v) => buf.write(v, o, 'ascii'); const d = (o, v) => buf.writeUInt32LE(v, o);
  w(0, 'RIFF'); d(4, buf.length - 8); w(8, 'WAVEfmt '); d(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); d(24, rate); d(28, rate * 4); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); w(36, 'data'); d(40, len * 4);
  for (let i = 0; i < len; i++) { buf.writeInt16LE(Math.max(-1, Math.min(1, L[i])) * 32767, 44 + i * 4); buf.writeInt16LE(Math.max(-1, Math.min(1, R[i])) * 32767, 46 + i * 4); }
  return buf;
}
const wavPath = '.cache/vl/loop-30s.wav';
writeFileSync(wavPath, makeWav());

async function core(page, tag, { withFile = true } = {}) {
  const res = {};
  await page.goto(`${SITE}/`, { waitUntil: 'load' });
  const tool = page.locator('[data-tool=loop-to-kit]');
  await tool.waitFor();
  const start = tool.locator('[data-tool-primary]');
  if (withFile) {
    // Not ready: the primary answers a press by pointing at the file input.
    const before = await start.getAttribute('aria-disabled');
    // A real pointer press at the button's own position: it carries aria-disabled, which a locator click refuses.
    const nb = await start.boundingBox();
    await page.mouse.click(nb.x + nb.width / 2, nb.y + nb.height / 2);
    await page.waitForTimeout(200);
    const focused = await page.evaluate(() => document.activeElement?.id);
    if (before !== 'true' || focused !== 'dkcFile') fail(`${tag}: not-ready press did not point at the file input (${before}, ${focused})`);
    const fc = page.waitForEvent('console', () => false).catch(() => null);
    await page.locator('#dkcFile').setInputFiles(wavPath);
    await page.waitForFunction(() => document.querySelector('[data-tool-input=dkcfile-name]')?.textContent, null, { timeout: 20000 });
    await page.waitForTimeout(500);
    res.readyLabel = (await start.textContent())?.trim();
    if (!/slice/i.test(res.readyLabel || '')) fail(`${tag}: ready button does not name the action: ${res.readyLabel}`);
    if (await start.getAttribute('aria-disabled') === 'true') fail(`${tag}: primary still not ready with a file loaded`);
    await start.click();
  } else {
    await tool.locator('[data-demo-sample]').click();
    await page.waitForFunction(() => document.querySelector('[data-tool=loop-to-kit]')?.dataset.state !== 'idle', null, { timeout: 20000 }).catch(() => {});
    await page.waitForFunction(() => document.querySelector('[data-tool=loop-to-kit] [data-tool-primary]')?.getAttribute('aria-disabled') !== 'true', null, { timeout: 20000 });
    res.readyLabel = (await start.textContent())?.trim();
    await start.click();
  }
  // Working state: a progressbar that is shown while running.
  const stage = tool.locator('[role=progressbar]');
  await stage.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  const seen = await stage.isVisible().catch(() => false);
  if (!seen) fail(`${tag}: progress bar never shown`);
  else res.progress = await stage.getAttribute('aria-valuenow');
  await page.waitForFunction(() => document.querySelector('[data-tool=loop-to-kit]')?.dataset.state === 'success', null, { timeout: 60000 });
  await page.waitForTimeout(600);
  const out = await tool.locator('[data-tool-output]').textContent();
  res.output = out?.trim();
  const total = num(out);
  if (!(total >= 8 && total <= 400)) fail(`${tag}: hit count out of bounds: ${out}`);
  const hits = await tool.locator('.dkc-hit').count();
  if (hits !== total) fail(`${tag}: markers ${hits} != reported ${total}`);
  res.pads = await tool.locator('[data-pad]').count();
  if (res.pads !== total) fail(`${tag}: pads ${res.pads} != hits ${total}`);
  if (hits && res.pads === total && total) res.ok = true;

  // Sensitivity slider: visible value, and the result follows it.
  const sens = tool.locator('#dkcSens');
  const valueBefore = await tool.locator('output[for=dkcSens]').textContent();
  await sens.focus(); for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  const valueAfter = await tool.locator('output[for=dkcSens]').textContent();
  if (valueBefore === valueAfter) fail(`${tag}: slider value label does not change (${valueAfter})`);
  await tool.getByRole('button', { name: 'Re-slice' }).click();
  await page.waitForFunction(() => document.querySelector('[data-tool=loop-to-kit]')?.dataset.state === 'success', null, { timeout: 60000 });
  await page.waitForTimeout(400);
  const out2 = await tool.locator('[data-tool-output]').textContent();
  const total2 = num(out2);
  if (total2 < total) fail(`${tag}: higher sensitivity found fewer hits (${total} -> ${total2})`);
  res.sens = `${valueBefore} -> ${valueAfter}, hits ${total} -> ${total2}`;

  // Play: pauses on second press, label switches; seek not offered (loop is a fixed bar).
  const play = tool.locator('.dkc-play');
  await play.click();
  await page.waitForTimeout(350);
  const l1 = await play.getAttribute('aria-label');
  const playing = l1 === 'Pause';
  await page.waitForTimeout(400);
  await play.click();
  await page.waitForTimeout(200);
  const l2 = await play.getAttribute('aria-label');
  if (!playing || l1 === l2) fail(`${tag}: play does not toggle (${l1} / ${l2})`);
  res.play = `${l1} -> ${l2}`;
  // Pads: a press flashes its on state.
  const pad = tool.locator('[data-pad]').first();
  await pad.dispatchEvent('pointerdown');
  await page.waitForTimeout(60);
  if ((await pad.getAttribute('data-on')) === null) fail(`${tag}: pad shows no pressed state`);
  // Export WAV.
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), tool.getByRole('button', { name: /wav/i }).click()]);
  const p = `.cache/vl/${tag}.wav`; await dl.saveAs(p);
  const bytes = readFileSync(p);
  const head = bytes.subarray(0, 4).toString('ascii');
  const dataLen = bytes.readUInt32LE(40);
  const secs = dataLen / bytes.readUInt32LE(28);
  if (head !== 'RIFF' || bytes.subarray(8, 12).toString('ascii') !== 'WAVE' || dataLen < 44100) fail(`${tag}: export is not a WAV or is empty (${head}, ${dataLen})`);
  res.export = `${head}/WAVE ${bytes.length} bytes ${secs.toFixed(2)} s`;; res.exportBytes = bytes.length;
  // First screen: input, start, result, its controls and export inside the viewport at 1440x900.
  const vp = page.viewportSize();
  if (vp.width >= 1366) {
    const box = await tool.boundingBox();
    const exp = await tool.locator('.dkc-export-line').boundingBox();
    if (box.y < 0 || exp.y + exp.height > vp.height) fail(`${tag}: tool loop not inside the first screen (tool top ${box.y}, export bottom ${exp.y + exp.height}, viewport ${vp.height})`);
    res.firstScreen = `tool ${Math.round(box.y)}..${Math.round(box.y + box.height)}`;
  }
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  if (sw[0] > sw[1] + 1) fail(`${tag}: horizontal overflow ${sw}`);
  return res;
}

async function main() {
  const browser = BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const consoleErrors = [], failed = [];
  // WebKit logs a cancelled same-origin RSC prefetch (navigation away) as "access control checks": a cancel, not a failure.
  const notice = /Report Only|report-only|access control checks/;
  page.on('console', (m) => { if (m.type() === 'error' && !notice.test(m.text())) consoleErrors.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => consoleErrors.push(String(e).slice(0, 160)));
  page.on('requestfailed', (r) => { const u = new URL(r.url()); if (u.origin === new URL(SITE).origin) { const e = r.failure()?.errorText || ''; if (!/ABORTED|cancelled/i.test(e)) failed.push(`${r.method()} ${u.pathname} ${e}`); } });
  page.on('response', (r) => { const u = new URL(r.url()); if (u.origin === new URL(SITE).origin && r.status() >= 400) failed.push(`${r.status()} ${u.pathname}`); });

  const controls = [];
  const desktop = await core(page, 'desktop');
  controls.push({ name: 'upload+slice', ok: !!desktop.output, detail: desktop.output || '' });
  controls.push({ name: 'play/pause', ok: /pause/i.test(desktop.play || ''), detail: desktop.play || '' });
  controls.push({ name: 'sensitivity+reslice', ok: !!desktop.sens, detail: desktop.sens || '' });
  const demo = await core(page, 'demo', { withFile: false });
  controls.push({ name: 'demo sample', ok: !!demo.output, detail: demo.output || '' });

  // Phone, no WebGPU, touch.
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, acceptDownloads: true });
  await pctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const phone = await pctx.newPage();
  phone.on('console', (m) => { if (m.type() === 'error' && !notice.test(m.text())) consoleErrors.push('phone: ' + m.text().slice(0, 160)); });
  phone.on('pageerror', (e) => consoleErrors.push('phone: ' + String(e).slice(0, 160)));
  phone.on('response', (r) => { const u = new URL(r.url()); if (u.origin === new URL(SITE).origin && r.status() >= 400) failed.push(`${r.status()} ${u.pathname}`); });
  await phone.goto(`${SITE}/`, { waitUntil: 'load' });
  const ptool = phone.locator('[data-tool=loop-to-kit]');
  const pbox = await ptool.boundingBox();
  const pstart = await ptool.locator('[data-tool-primary]').boundingBox();
  if (!pbox || pbox.y > 250 || !pstart || pstart.y + pstart.height > 844) fail('phone: tool or start button not on the first screen');
  const pm = await core(phone, 'phone');
  controls.push({ name: 'phone core', ok: !!pm.output, detail: pm.output || '' });

  // Every page: opens, no overflow; contact form stores a message.
  const pages = ['/', '/contact/', '/privacy/', '/pricing/', '/cookies/', '/terms/', '/refund/'];
  for (const p of pages) {
    const r = await page.goto(`${SITE}${p}`, { waitUntil: 'load' });
    if (!r || r.status() !== 200) fail(`${p}: status ${r?.status()}`);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    if (sw[0] > sw[1] + 1) fail(`${p}: desktop overflow ${sw}`);
    const h1 = await page.locator('h1').count();
    if (h1 !== 1) fail(`${p}: ${h1} h1 elements`);
    const rp = await phone.goto(`${SITE}${p}`, { waitUntil: 'load' });
    if (!rp || rp.status() !== 200) fail(`${p}: phone status ${rp?.status()}`);
    const swp = await phone.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    if (swp[0] > swp[1] + 1) fail(`${p}: phone overflow ${swp}`);
  }
  // Phone menu.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${SITE}/`, { waitUntil: 'load' });
  const menuBtn = page.locator('header button[aria-controls], header .dkc-menu-btn').first();
  let menuOk = true;
  if (await menuBtn.count()) {
    await menuBtn.click(); await page.waitForTimeout(250);
    const link = page.locator('header a[href="/pricing/"]:visible').first();
    if (!(await link.isVisible())) menuOk = false;
    await menuBtn.click().catch(() => {});
  } else {
    menuOk = await page.locator('header a[href="/pricing/"]').first().isVisible().catch(() => false);
  }
  controls.push({ name: 'phone menu', ok: menuOk, detail: '' });
  await page.setViewportSize({ width: 1440, height: 900 });

  // Contact form.
  await page.goto(`${SITE}/contact/`, { waitUntil: 'load' });
  const form = page.locator('form[data-shipsite-contact]');
  await form.locator('[name=message]').fill(`Verify-live message ${Date.now()}: does the tool accept 24-bit WAV?`);
  await form.locator('[name=email]').fill('qa@example.com');
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/_site/contact') && r.request().method() === 'POST', { timeout: 15000 }),
    form.locator('button[type=submit], button:not([type])').first().click(),
  ]);
  await page.waitForTimeout(500);
  const status = (await page.locator('[data-shipsite-status]').textContent())?.trim();
  if (resp.status() !== 200 || !/sent|stored|received|thank/i.test(status || '')) fail(`contact: ${resp.status()} '${status}'`);
  controls.push({ name: 'contact form', ok: resp.status() === 200, detail: `${resp.status()} ${status}` });

  // Internal links answer.
  const links = new Set();
  for (const p of pages) { await page.goto(`${SITE}${p}`, { waitUntil: 'load' }); const hs = await page.evaluate(() => Array.from(document.querySelectorAll('a[href]')).map((x) => x.getAttribute('href') || '')); for (let h of hs) { h = h.split('#')[0]; if (h.startsWith('/') && h !== '/' && !h.startsWith('/api')) links.add(h); } }
  for (const l of links) { const r = await page.request.get(`${SITE}${l}`); if (r.status() >= 400) fail(`link ${l}: ${r.status()}`); }

  const summary = { controls, downloads: [{ name: 'wav', ok: /RIFF\/WAVE/.test(desktop.export || ''), type: 'RIFF/WAVE', bytes: Number(desktop.exportBytes || 0) }, { name: 'wav phone', ok: /RIFF\/WAVE/.test(pm.export || ''), type: 'RIFF/WAVE', bytes: Number(pm.exportBytes || 0) }], overflow: [], consoleErrors, failedRequests: failed };
  console.log('VERIFY_LIVE ' + JSON.stringify(summary));
  await browser.close();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
}
main().catch((e) => { console.error(e); process.exit(1); });
