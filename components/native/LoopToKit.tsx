"use client";

import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Dropzone, Field, PrimaryAction, ToolFrame } from "@/components/Layout";
import { findHitsProgress as findHits, demoLoopFile, makeDemoLoop, waveform, type Hit, type HitKind } from "@/lib/dkc-slicer";
import type { UiStrings } from "@/lib/ui-strings";

const KIND_LABEL: Record<HitKind, "kick" | "snare" | "hiHat"> = { K: "kick", S: "snare", H: "hiHat" };

type Stage = "idle" | "decoding" | "ready" | "working" | "success" | "error";
type Load = { buffer: AudioBuffer; file: File; name: string };

export function LoopToKit({ ui, id }: { ui: UiStrings; id: string }) {
  const inputId = useId();
  const ctxRef = useRef<AudioContext | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const cancelRef = useRef(false);
  const runRef = useRef(0);
  const [load, setLoad] = useState<Load | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<"unreadable" | "short" | null>(null);
  const [sens, setSens] = useState(5);
  const [hits, setHits] = useState<Hit[]>([]);
  const [bars, setBars] = useState<number[]>([]);
  const [barCount, setBarCount] = useState(160);
  const waveRef = useRef<HTMLDivElement>(null);
  const dataRef = useRef<Float32Array | null>(null);
  useEffect(() => {
    const fit = () => { const w = waveRef.current?.clientWidth || 640; setBarCount(Math.max(40, Math.min(200, Math.floor((w - 24) / 4)))); };
    fit(); const ro = new ResizeObserver(fit); if (waveRef.current) ro.observe(waveRef.current);
    window.addEventListener("resize", fit);
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); };
  }, []);
  useEffect(() => { if (dataRef.current) setBars(waveform(dataRef.current, barCount)); }, [barCount]);
  const [progress, setProgress] = useState(0);
  const [exported, setExported] = useState(false);

  // A 16-bit WAV with three channels (kick, snare, hi-hat), each hit where it sat in the loop.
  const exportWav = () => {
    if (!load) return;
    const buf = load.buffer;
    const rate = buf.sampleRate;
    const len = buf.length;
    const src = buf.getChannelData(0);
    const chans = [Float32Array.from(src), new Float32Array(len), new Float32Array(len)];
    for (const hit of hits) {
      const a = Math.round(hit.start * rate);
      const b = Math.min(len, Math.round(hit.end * rate));
      const out = chans[hit.kind === "K" ? 0 : hit.kind === "S" ? 1 : 2];
      for (let i = a; i < b; i++) out[i] = src[i];
    }
    const bytes = 44 + len * 3 * 2;
    const dw = new DataView(new ArrayBuffer(bytes));
    const str = (o, s) => { for (let i = 0; i < s.length; i++) dw.setUint8(o + i, s.charCodeAt(i)); };
    str(0, "RIFF"); dw.setUint32(4, bytes - 8, true); str(8, "WAVE"); str(12, "fmt ");
    dw.setUint32(16, 16, true); dw.setUint16(20, 1, true); dw.setUint16(22, 3, true); dw.setUint32(24, rate, true);
    dw.setUint32(28, rate * 6, true); dw.setUint16(32, 6, true); dw.setUint16(34, 16, true);
    str(36, "data"); dw.setUint32(40, len * 6, true);
    let o = 44;
    for (let i = 0; i < len; i++) for (const c of chans) { const v = Math.max(-1, Math.min(1, c[i])); dw.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
    const name = (load.name.replace(/\.[^.]+$/, "") || "loop") + "-kit.wav";
    const url = URL.createObjectURL(new Blob([dw], { type: "audio/wav" }));
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    setExported(true);
  };
  const [playing, setPlaying] = useState(false);
  const [pressed, setPressed] = useState<string | null>(null);
  const overRef = useRef(false);
  const [over, setOver] = useState(false);

  const context = () => {
    if (!ctxRef.current) ctxRef.current = new AudioContext();
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
    return ctxRef.current;
  };
  const stopLoop = useCallback(() => {
    srcRef.current?.stop();
    srcRef.current = null;
    setPlaying(false);
  }, []);
  useEffect(() => () => { srcRef.current?.stop(); void ctxRef.current?.close(); }, []);

  const decode = useCallback(async (file: File) => {
    stopLoop();
    setHits([]); setBars([]); dataRef.current = null; setError(null);
    setStage("decoding");
    try {
      const bytes = await file.arrayBuffer();
      const buffer = await context().decodeAudioData(bytes);
      if (buffer.duration < 0.5) { setLoad(null); setError("short"); setStage("error"); return; }
      setLoad({ buffer, file, name: file.name });
      dataRef.current = buffer.getChannelData(0);
      setBars(waveform(dataRef.current, barCount));
      setStage("ready");
      if (autoRef.current) { autoRef.current = false; await slice(buffer, sens); }
    } catch {
      setLoad(null); setError("unreadable"); setStage("error");
    }
  }, [stopLoop]);

  const autoRef = useRef(false);
  const onFile = (file: File | undefined | null) => { if (file) { autoRef.current = true; void decode(file); } };

  const slice = useCallback(async (buf?: AudioBuffer, sensAt?: number) => {
    const target = buf ?? load?.buffer;
    if (!target) return;
    const run = ++runRef.current;
    cancelRef.current = false;
    setHits([]); setError(null); setExported(false);
    setProgress(0);
    setStage("working");
    await new Promise((r) => setTimeout(r, 30));
    const data = target.getChannelData(0);
    const found = await findHits(data, target.sampleRate, sensAt ?? sens, (done) => {
      if (cancelRef.current || run !== runRef.current) return;
      setProgress(done);
    }, () => cancelRef.current || run !== runRef.current);
    if (!found || cancelRef.current || run !== runRef.current) return;
    setProgress(1);
    await new Promise((r) => setTimeout(r, 120));
    if (cancelRef.current || run !== runRef.current) return;
    setHits(found);
    setStage("success");
  }, [load, sens]);

  const cancel = () => { cancelRef.current = true; runRef.current++; setStage(load ? "ready" : "idle"); };

  const toggleLoop = () => {
    if (!load) return;
    if (playing) { stopLoop(); return; }
    const ctx = context();
    const src = ctx.createBufferSource();
    src.buffer = load.buffer;
    src.connect(ctx.destination);
    src.onended = () => { srcRef.current = null; setPlaying(false); };
    src.start();
    srcRef.current = src;
    setPlaying(true);
  };

  const hitBuffers = useRef<Record<HitKind, AudioBuffer[]>>({ K: [], S: [], H: [] });
  if (load && (stage === "success")) {
    const groups: Record<HitKind, AudioBuffer[]> = { K: [], S: [], H: [] };
    for (const hit of hits) {
      const buf = load.buffer;
      const a = Math.round(hit.start * buf.sampleRate);
      const len = Math.max(1, Math.round(hit.end * buf.sampleRate) - a);
      const slice = context().createBuffer(1, len, buf.sampleRate);
      slice.getChannelData(0).set(buf.getChannelData(0).subarray(a, a + len));
      groups[hit.kind].push(slice);
    }
    hitBuffers.current = groups;
  }

  const playPad = (kind: HitKind, n: number) => {
    const buffer = hitBuffers.current[kind]?.[n - 1];
    if (!buffer) return;
    const ctx = context();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();
    const key = `${kind}${n}`;
    setPressed(key);
    window.setTimeout(() => setPressed((p) => (p === key ? null : p)), 140);
  };

  const notReady = !load;
  const kindState = stage === "decoding" || stage === "working" ? "loading" : stage === "error" ? "error" : stage === "success" ? "success" : "idle";
  const counts = { K: 0, S: 0, H: 0 };
  hits.forEach((h) => { counts[h.kind]++; });
  const shown = stage === "success";
  const total = shown ? hits.length : 0;
  const frameState = stage === "working" ? "working" : stage === "error" ? "error" : stage === "success" ? "result" : "idle";

  return (
    <div data-tool-output="" data-tool="loop-to-kit" data-capability="loop-to-kit" data-operation="slice" data-state={kindState} data-error={error ? (error === "short" ? "too_short" : "unreadable_file") : undefined}>
      <ToolFrame id={id} label="Drumkit Clone" state={frameState} error={error ? (error === "short" ? "too_short" : "unreadable_file") : undefined} className="dkc-tool">
        <div className="dkc-work">
          <div className="dkc-dropwrap" data-over={over ? "" : undefined}
            onDragOver={(e: DragEvent) => { e.preventDefault(); if (!over) setOver(true); }}
            onDragLeave={(e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
            onDrop={(e: DragEvent) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files?.[0]); }}>
          <Dropzone className="dkc-drop" over={over}
            file={<input id="dkcfile" data-tool-input="dkcfile" type="file" accept="audio/*,.mp3,.wav,.ogg" onChange={(e: ChangeEvent<HTMLInputElement>) => onFile(e.target.files?.[0])} />}
            choose={ui.chooseFile}>
            <svg className="dkc-upload" aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4m0 0L7 9m5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
            <strong>{ui.dropTitle}</strong>
            <span className="dkc-drop-hint">{ui.dropHint}</span>
            {load ? <span className="dkc-drop-file" data-tool-input="dkcfile-name">{ui.chosen}: {load.name}</span> : null}
          </Dropzone>
          </div>
          {error ? <p className="dkc-error" role="alert">{error === "short" ? ui.tooShort : ui.couldNotRead}</p> : null}
          <div className="dkc-row">
            <PrimaryAction className="dkc-primary" aria-disabled={notReady || stage === "working"} aria-busy={stage === "working"}
              hint={stage === "working" ? undefined : ui.addLoopHint}
              data-tool-run="" data-tool-primary="" data-tool-action="primary" data-jtbd-action="primary" onClick={() => { if (stage === "working") { cancel(); return; } if (load) { void slice(); } else { const el = document.getElementById("dkcfile") as HTMLInputElement | null; el?.focus(); setOver(true); window.setTimeout(() => setOver(false), 600); } }}>
              {stage === "working" ? `${ui.slicing}…` : notReady ? ui.addLoop : ui.sliceLoop}
            </PrimaryAction>
            <button type="button" className="dkc-link" data-demo-sample="" onClick={() => onFile(demoLoopFile())}>{ui.tryDemo}</button>
          </div>
          <div className="dkc-stage" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={ui.findingHits} hidden={stage !== "working"}>
            <span className="dkc-stage-text">{`${ui.findingHits}… ${Math.round(progress * 100)}%`}</span>
            <span className="dkc-stage-bar"><span style={{ width: `${progress * 100}%` }} /></span>
            <button type="button" className="dkc-ghost" onClick={cancel}>{ui.cancel}</button>
          </div>
          <div className="dkc-out" hidden={!load}>
            <div ref={waveRef} className="dkc-wave" aria-hidden={!shown} data-shown={shown ? "" : undefined}>
              {bars.map((h, i) => <span key={i} className="dkc-bar" style={{ height: `${Math.max(6, h * 100)}%` }} />)}
              {shown ? hits.map((h, i) => <span key={i} className="dkc-hit" data-hit={h.kind} style={{ left: `${(h.start / (load?.buffer.duration || 1)) * 100}%` }}>{h.kind}</span>) : null}
            </div>
            <div className="dkc-row dkc-controls">
              <button type="button" className="dkc-play" aria-label={playing ? ui.pause : ui.play} onClick={toggleLoop} disabled={!load}>
                {playing ? <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3.5" height="12" rx="1" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" /></svg>
                  : <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11a.6.6 0 0 0 .92.5l8.4-5.5a.6.6 0 0 0 0-1L4.92 2a.6.6 0 0 0-.92.5z" /></svg>}
              </button>
              <Field className="dkc-sens" label={ui.sensitivity} htmlFor="dkcSens" value={ui.sensitivityValue.replace("{n}", String(sens))}>
                <input id="dkcSens" data-tool-input="dkcsens" type="range" min="1" max="10" step="1" value={sens} onChange={(e: ChangeEvent<HTMLInputElement>) => setSens(Number(e.target.value))} />
              </Field>
              <button type="button" className="dkc-ghost" onClick={() => void slice()} disabled={!load || stage === "working"}>{ui.reSlice}</button>
            </div>
            {stage === "success" && !hits.length ? <p className="dkc-error" role="status">{ui.noHits}</p> : null}
            <p className="dkc-export-line" hidden={!shown}>
              <button type="button" className="dkc-ghost" onClick={exportWav}>{ui.exportWav}</button>
              {exported ? <span role="status">{ui.exported}</span> : null}
            </p>
            <p className="dkc-count" data-tool-output="" aria-live="polite">{shown ? `${total} ${ui.hits} · ${counts.K} ${ui.kick} · ${counts.S} ${ui.snare} · ${counts.H} ${ui.hiHat}` : ""}</p>
            <div className="dkc-pads" aria-hidden={!shown}>
              {(["K", "S", "H"] as HitKind[]).map((kind) => (
                <div key={kind} className="dkc-pad-group" role="group" aria-label={ui[KIND_LABEL[kind]]}>
                  {Array.from({ length: shown ? counts[kind] : 0 }, (_, n) => (
                    <button key={n} type="button" data-pad={kind} data-on={pressed === `${kind}${n + 1}` ? "" : undefined} aria-label={ui.pad.replace("{kind}", ui[KIND_LABEL[kind]]).replace("{n}", String(n + 1))}
                      onPointerDown={() => playPad(kind, n + 1)} onClick={(e) => { if (e.detail === 0) playPad(kind, n + 1); }}>{n + 1}</button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </ToolFrame>
    </div>
  );
}
