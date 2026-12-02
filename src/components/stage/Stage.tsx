"use client";

import { useEffect, useState } from "react";
import type { Stage as StageData } from "@/lib/content";
import { GuidedCode, type CodeFile, type CodeRef } from "../GuidedCode";
import { Diagram } from "./Diagram";

/**
 * The stage next to the text: it follows the reading. On narrative sections it shows the isometric diagram in the
 * state of that section; on sections about code it shows the code with the lines being explained.
 */
export function StagePanel({
  stage,
  sections,
  files,
  refs,
  labels,
}: {
  stage: StageData | null;
  sections: number;
  files: CodeFile[];
  refs: CodeRef[];
  labels: { diagram: string; code: string; copy: string; copied: string; lines: string };
}) {
  const [current, setCurrent] = useState(0);
  const [manual, setManual] = useState<{ view: "diagram" | "code"; at: number } | null>(null);

  useEffect(() => {
    const els = Array.from({ length: sections }, (_, i) => document.getElementById(`s-${i}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (seen) setCurrent(Number(seen.target.id.slice(2)));
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  const ref = refs.find((r) => r.section === current) ?? null;
  // the diagram state of a section is the last one defined at or before it
  const stateIndex = stage ? Math.max(0, stage.states.reduce((k, s, i) => (s.section <= current ? i : k), 0)) : 0;
  const auto: "diagram" | "code" = !stage ? "code" : !files.length ? "diagram" : ref ? "code" : "diagram";
  // a view picked by hand holds until the reader reaches another section
  const view = manual && manual.at === current ? manual.view : auto;
  const lastCode = ref ?? [...refs].reverse().find((r) => r.section <= current) ?? refs[0] ?? null;

  return (
    <div className="stage">
      {stage && files.length > 0 && (
        <div className="stage-tabs" role="tablist">
          <button role="tab" aria-selected={view === "diagram"} className={view === "diagram" ? "on" : ""} onClick={() => setManual({ view: "diagram", at: current })}>
            ◇ {labels.diagram}
          </button>
          <button role="tab" aria-selected={view === "code"} className={view === "code" ? "on" : ""} onClick={() => setManual({ view: "code", at: current })}>
            {"</>"} {labels.code}
          </button>
        </div>
      )}
      {view === "diagram" && stage ? (
        <div className="stage-diagram">
          <p className="stage-title">{stage.title}</p>
          <Diagram stage={stage} stateIndex={stateIndex} />
          <div className="stage-caption">
            <div className="stage-dots">
              {stage.states.map((s, i) => (
                <i key={i} className={i === stateIndex ? "on" : i < stateIndex ? "past" : ""} />
              ))}
            </div>
            <p aria-live="polite">{stage.states[stateIndex]?.caption}</p>
          </div>
        </div>
      ) : (
        <GuidedCode files={files} active={view === "code" ? lastCode : null} labels={labels} />
      )}
    </div>
  );
}
