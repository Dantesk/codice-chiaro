"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Figure as FigureData } from "@/lib/content";
import { ChartView } from "./ChartView";
import { SequenceView } from "./SequenceView";

// WebGL only in the browser, and only once the figure is about to be seen
const SceneView = dynamic(() => import("./SceneView").then((m) => m.SceneView), { ssr: false, loading: () => <div className="fig-loading" /> });

export interface FigureLabels {
  play: string;
  pause: string;
  prev: string;
  next: string;
  step: string;
  drag: string;
  source: string;
}

/** A figure with optional step-by-step playback (scenes and sequence diagrams). */
export function Figure({ fig, labels, index, lang }: { fig: FigureData; labels: FigureLabels; index: number; lang: string }) {
  const steps = fig.kind === "scene3d" ? fig.steps.map((s) => s.caption) : fig.kind === "sequence" ? fig.messages.map((m) => m.caption) : [];
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [seen, setSeen] = useState(false);
  const ref = useRef<HTMLElement>(null);

  // starts when it scrolls into view, pauses when it leaves
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setSeen(true);
      setPlaying(e.isIntersecting);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !steps.length || !seen) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % (steps.length + 1)), step === steps.length ? 2600 : 3200);
    return () => clearTimeout(t);
  }, [playing, step, steps.length, seen]);

  // step 0 = the initial state, step k = after the k-th event
  const current = Math.max(0, step - 1);
  let body: ReactNode = null;
  if (fig.kind === "scene3d") body = seen ? <SceneView fig={fig} step={step} /> : <div className="fig-loading" />;
  if (fig.kind === "sequence") body = <SequenceView fig={fig} step={step} />;
  if (fig.kind === "chart") body = <ChartView fig={fig} visible={seen} lang={lang} />;

  return (
    <figure ref={ref} className="fig" data-kind={fig.kind}>
      <div className="fig-head">
        <span className="fig-n">FIG. {index + 1}</span>
        <span className="fig-title">{fig.title}</span>
        {fig.kind === "scene3d" && <span className="fig-hint">{labels.drag}</span>}
      </div>
      <div className="fig-body">{body}</div>
      {steps.length > 0 && (
        <div className="fig-steps">
          <button aria-label={labels.prev} onClick={() => (setPlaying(false), setStep((s) => Math.max(0, s - 1)))}>
            ◀
          </button>
          <button aria-label={playing ? labels.pause : labels.play} onClick={() => setPlaying(!playing)}>
            {playing ? "❚❚" : "▶"}
          </button>
          <button aria-label={labels.next} onClick={() => (setPlaying(false), setStep((s) => Math.min(steps.length, s + 1)))}>
            ▶▏
          </button>
          <div className="fig-dots">
            {steps.map((_, i) => (
              <i key={i} className={i < step ? "on" : ""} onClick={() => (setPlaying(false), setStep(i + 1))} />
            ))}
          </div>
          <p className="fig-step" aria-live="polite">
            {step === 0 ? fig.caption : (
              <>
                <b>
                  {labels.step} {step}/{steps.length}
                </b>{" "}
                {steps[current]}
              </>
            )}
          </p>
        </div>
      )}
      {steps.length === 0 && <figcaption>{fig.caption}</figcaption>}
      {fig.kind === "chart" && fig.source && (
        <p className="fig-source">
          {labels.source}: {fig.source}
        </p>
      )}
    </figure>
  );
}
