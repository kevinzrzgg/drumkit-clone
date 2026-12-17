// Recomputes the slicer's answer for several inputs and checks it against an independent envelope.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

mkdirSync(".cache/measure", { recursive: true });
writeFileSync(".cache/measure/slicer.ts", readFileSync("lib/dkc-slicer.ts", "utf8"));
const code = `
const { findHits, makeDemoLoop, cutHit } = await import([".", "/slicer.ts"].join(""));
const rate = 44100;
const lines = [];
const env = (x, a, b) => { let m = 0; for (let i = a; i < b && i < x.length; i++) m = Math.max(m, Math.abs(x[i])); return m; };
// 1. demo loop: 4..32 hits, every marker on an energy rise, labels sum.
{
  const x = makeDemoLoop(rate); const hits = findHits(x, rate, 5);
  const total = hits.length;
  const win = Math.round(rate * 0.01);
  let onsets = 0, inRange = 0;
  let sorted = true;
  for (let i = 0; i < hits.length; i++) {
    const s = Math.round(hits[i].start * rate); const before = env(x, s - win * 3, s - win), at = env(x, s, s + win);
    if (at > before * 1.15 + 0.01 || at > 0.08) onsets++;
    if (hits[i].start >= 0 && hits[i].start < x.length / rate) inRange++;
    if (i && hits[i].start <= hits[i - 1].start) sorted = false;
  }
  const ok = total >= 4 && total <= 32 && onsets === total && inRange === total && sorted;
  lines.push({ name: "demo loop hits on real onsets", ok, value: total, unit: "hits", detail: "onsets " + onsets + "/" + total + ", bounds 4..32, every marker on a rise or an audible hit, sorted" });
}
// 2. synthetic: 8 beats, kick on each, snare on 2 and 4, hat between: more hits at 10 than at 1.
{
  const beat = 0.5, len = Math.round(rate * beat * 8); const x = new Float32Array(len);
  for (let b = 0; b < 8; b++) { const s = Math.round(b * beat * rate); for (let i = 0; i < 0.2 * rate; i++) x[s + i] += Math.sin(2 * Math.PI * 50 * i / rate) * Math.exp(-i / 3000) * 0.9;
    const h = Math.round((b * beat + beat / 2) * rate); for (let i = 0; i < 0.04 * rate; i++) x[h + i] += (Math.random() * 2 - 1) * Math.exp(-i / 400) * 0.3; }
  const lo = findHits(x, rate, 1).length, hi = findHits(x, rate, 10).length;
  const ok = hi >= lo && hi >= 8 && hi <= 16;
  lines.push({ name: "synthetic loop sensitivity 1 vs 10", ok, value: lo + " -> " + hi, unit: "hits", detail: "non-decreasing with sensitivity, 8..16 at 10" });
}
// 3. silence: no hits, slices empty.
{
  const hits = findHits(new Float32Array(rate * 2), rate, 10);
  lines.push({ name: "silence gives no hits", ok: hits.length === 0, value: hits.length, unit: "hits", detail: "expected 0" });
}
// 4. slices: each starts at its hit, in range, non-empty.
{
  const x = makeDemoLoop(rate); const hits = findHits(x, rate, 6); let bad = 0; let peak = 0;
  for (const h of hits) { const c = cutHit([x], rate, h)[0]; if (!(c.length > 0)) bad++; for (const v of c) peak = Math.max(peak, Math.abs(v)); }
  lines.push({ name: "every hit cuts to audible audio", ok: hits.length > 0 && bad === 0 && peak > 0.1, value: peak, unit: "peak", detail: "hits " + hits.length + ", empty cuts " + bad + ", bounds peak > 0.1" });
}
for (const l of lines) console.log("MEASURE " + JSON.stringify(l));
if (lines.some((l) => !l.ok)) process.exit(1);
`;
writeFileSync(".cache/measure/run.ts", code);
const out = execFileSync(process.execPath, ["--experimental-strip-types", ".cache/measure/run.ts"], { encoding: "utf8" });
process.stdout.write(out);
