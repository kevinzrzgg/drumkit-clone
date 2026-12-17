// Drumkit Clone's slicer: onset detection and classification, on plain Float32 samples.
// Runs in the visitor's browser (and in checks/measure-slicer.mjs); no audio leaves the device.

export type HitKind = "K" | "H" | "S";
export type Hit = { kind: HitKind; start: number; end: number };

export const HIT_GAP_SECONDS = 0.06;
export const HIT_MAX_SECONDS = 0.35;
const HOP = 512;
const WIN = 1024;

/** Radix-2 FFT in place on real/imaginary arrays whose length is a power of two. */
function fft(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const r = re[i]; re[i] = re[j]; re[j] = r; const m = im[i]; im[i] = im[j]; im[j] = m; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

function frameFeatures(samples: Float32Array, at: number, rate: number, re: Float32Array, im: Float32Array, window: Float32Array, prevMag: Float32Array, first: boolean) {
  let sum = 0;
  for (let i = 0; i < WIN; i++) {
    const v = at + i < samples.length ? samples[at + i] : 0;
    re[i] = v * window[i]; im[i] = 0; sum += v * v;
  }
  fft(re, im);
  let low = 0, mid = 0, high = 0, total = 0, flux = 0;
  const bins = WIN / 2;
  for (let b = 1; b < bins; b++) {
    const m = re[b] * re[b] + im[b] * im[b];
    if (!first && m > prevMag[b]) flux += m - prevMag[b];
    prevMag[b] = m;
    const hz = (b * rate) / WIN;
    total += m;
    if (hz < 150) low += m;
    else if (hz < 1500) mid += m;
    else if (hz > 4500) high += m;
  }
  return { rms: Math.sqrt(sum / WIN), low: total ? low / total : 0, mid: total ? mid / total : 0, high: total ? high / total : 0, flux };
}

/**
 * Finds the hits in a loop. sensitivity 1..10: higher finds quieter hits.
 */
type Feats = { rms: number; low: number; mid: number; high: number; flux: number };

function collectFeatures(samples: Float32Array, rate: number): { feats: Feats[]; mean: number } {
  const frames = Math.max(1, Math.floor((samples.length - WIN) / HOP) + 1);
  const re = new Float32Array(WIN), im = new Float32Array(WIN);
  const window = new Float32Array(WIN);
  for (let i = 0; i < WIN; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WIN);
  const feats: Feats[] = new Array(frames);
  let mean = 0;
  const prevMag = new Float32Array(WIN / 2);
  for (let f = 0; f < frames; f++) {
    feats[f] = frameFeatures(samples, f * HOP, rate, re, im, window, prevMag, f === 0);
    mean += feats[f].rms;
  }
  return { feats, mean: mean / frames };
}

export function findHits(samples: Float32Array, rate: number, sensitivity: number): Hit[] {
  const { feats, mean } = collectFeatures(samples, rate);
  return pickHits(samples, rate, sensitivity, feats, mean);
}

/**
 * The same search, yielding to the page between chunks so a progress bar can move.
 * `onProgress(done)` runs with 0..1. Returns null when `cancelled()` says so.
 */
export async function findHitsProgress(samples: Float32Array, rate: number, sensitivity: number,
  onProgress?: (done: number) => void, cancelled?: () => boolean): Promise<Hit[] | null> {
  const frames = Math.max(1, Math.floor((samples.length - WIN) / HOP) + 1);
  const re = new Float32Array(WIN), im = new Float32Array(WIN);
  const window = new Float32Array(WIN);
  for (let i = 0; i < WIN; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WIN);
  const feats: Feats[] = new Array(frames);
  let mean = 0;
  const prevMag = new Float32Array(WIN / 2);
  const CHUNK = 256;
  for (let f = 0; f < frames; f++) {
    feats[f] = frameFeatures(samples, f * HOP, rate, re, im, window, prevMag, f === 0);
    mean += feats[f].rms;
    if (f % CHUNK === CHUNK - 1) {
      onProgress?.((f + 1) / frames * 0.9);
      await new Promise((r) => setTimeout(r, 0));
      if (cancelled?.()) return null;
    }
  }
  onProgress?.(0.92);
  const hits = pickHits(samples, rate, sensitivity, feats, mean / frames);
  onProgress?.(1);
  return hits;
}

function pickHits(samples: Float32Array, rate: number, sensitivity: number, feats: Feats[], mean: number): Hit[] {
  const sens = Math.min(10, Math.max(1, sensitivity));
  const frames = feats.length;
  const noise = Math.max(0.004, mean * 0.14);
  const fluxMean = feats.reduce((a, x) => a + x.flux, 0) / Math.max(1, frames);
  const threshold = Math.max(1e-6, fluxMean) * (3.2 - sens * 0.26);
  const gapFrames = Math.max(1, Math.floor((HIT_GAP_SECONDS * rate) / HOP));
  const peaks: number[] = [];
  let last = -gapFrames;
  for (let f = 0; f < frames - 1; f++) {
    if (feats[f].rms < noise) continue;
    const e = feats[f].flux;
    const prev = f ? feats[f - 1].flux : 0;
    if (e < threshold || e < prev || e <= feats[f + 1].flux) continue;
    const before = Math.min(prev, f > 1 ? feats[f - 2].flux : 0);
    if (e < before * 1.25) continue;
    if (f - last < gapFrames) { if (peaks.length && e > feats[peaks[peaks.length - 1]].flux) peaks[peaks.length - 1] = f; continue; }
    peaks.push(f); last = f;
  }
  const hits = peaks.map((f) => {
    const { low, mid, high } = feats[f];
    const kind: HitKind = low > 0.45 ? "K" : high > 0.12 && high > mid * 1.3 ? "H" : "S";
    return { kind, start: (f * HOP + WIN / 2) / rate, end: 0 };
  });
  const maxLength = HIT_MAX_SECONDS * rate;
  for (let i = 0; i < hits.length; i++) {
    const s = Math.round(hits[i].start * rate);
    const next = i + 1 < hits.length ? hits[i + 1].start * rate : samples.length;
    hits[i].start = refineStart(samples, s, noise) / rate;
    hits[i].end = Math.min(next, s + maxLength) / rate;
  }
  return hits;
}

/** Steps back from the frame centre to the first sample where the level passes the threshold. */
function refineStart(samples: Float32Array, from: number, threshold: number): number {
  let at = Math.max(0, from - 1024);
  const floor = threshold * 0.35;
  while (at < from && Math.abs(samples[at]) < floor) at++;
  return Math.max(0, at - 64);
}

/** One hit as its own AudioBuffer data (mono or channel-wise), starting a little before the onset. */
export function cutHit(samples: Float32Array[], rate: number, hit: Hit, lead = 0.004): Float32Array[] {
  const s = Math.max(0, Math.round((hit.start - lead) * rate));
  const e = Math.min(samples[0].length, Math.round(hit.end * rate));
  return samples.map((channel) => channel.slice(s, Math.max(s + 1, e)));
}

/** The demo loop: two bars, kick hat snare hat on the eighths at 240 BPM. Deterministic, so its result is stable. */
export function makeDemoLoop(rate: number): Float32Array {
  const bar = 1;
  const eighth = bar / 8;
  const length = Math.round(rate * bar * 2);
  const out = new Float32Array(length);
  const pattern = "KHSHKHSH";
  let seed = 7;
  const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed / 0x3fffffff) - 1; };
  for (let b = 0; b < 2; b++) {
    for (let step = 0; step < 8; step++) {
      const kind = pattern[step];
      const start = Math.round((b * bar + step * eighth) * rate);
      const dur = kind === "K" ? 0.22 : kind === "S" ? 0.2 : 0.07;
      const n = Math.round(dur * rate);
      let phase = 0;
      for (let i = 0; i < n && start + i < length; i++) {
        const t = i / rate;
        let v = 0;
        if (kind === "K") { const f = 110 * Math.exp(-t * 22) + 55; phase += (2 * Math.PI * f) / rate; v = Math.sin(phase) * Math.exp(-t * 18); }
        else if (kind === "S") { phase += (2 * Math.PI * 240) / rate; v = 0.4 * noise() * Math.exp(-t * 22) + 0.5 * Math.sin(phase) * Math.exp(-t * 16); }
        else { v = 0.7 * noise() * Math.exp(-t * 60); }
        out[start + i] += v * 0.8;
      }
    }
  }
  return out;
}

/** Peak levels of `bars` buckets, 0..1, for the waveform. */
export function waveform(samples: Float32Array, bars: number): number[] {
  const out: number[] = [];
  const size = Math.max(1, Math.floor(samples.length / bars));
  for (let b = 0; b < bars; b++) {
    let peak = 0;
    for (let i = b * size; i < Math.min(samples.length, (b + 1) * size); i++) peak = Math.max(peak, Math.abs(samples[i]));
    out.push(peak);
  }
  const max = Math.max(...out, 0.01);
  return out.map((v) => v / max);
}

/** A one-second 16-bit mono WAV built from samples: the demo loop as a File the tool can load like an upload. */
export function demoLoopFile(rate = 44100): File {
  const samples = makeDemoLoop(rate);
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return new File([buf], "demo-loop.wav", { type: "audio/wav" });
}
