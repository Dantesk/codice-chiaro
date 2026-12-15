"use client";

import { useMemo, useState } from "react";
import { useReadingSection } from "@/lib/reading";
import type { SectionView as ViewData, Stage as StageData } from "@/lib/content";
import { GuidedCode, type CodeFile, type CodeRef } from "../GuidedCode";
import { Diagram } from "./Diagram";
import { SectionView, type ViewLabels } from "./SectionView";

type Mode = "diagram" | "view" | "code";

/**
 * The stage next to the text: it follows the reading. Each section gets the view that fits its content: its own
 * view when it has one (tiers, comparison, decision, timeline…), the code with the lines being explained on
 * sections about code, otherwise the isometric diagram in the state of that section.
 */
export function StagePanel({
  stage,
  views,
  sections,
  files,
  refs,
  labels,
}: {
  stage: StageData | null;
  views: ViewData[];
  sections: number;
  files: CodeFile[];
  refs: CodeRef[];
  labels: { diagram: string; code: string; copy: string; copied: string; lines: string; view: ViewLabels & Record<ViewData["kind"] | "tab", string> };
}) {
  // same reading position as the reading bar (one shared computation)
  const ids = useMemo(() => Array.from({ length: sections }, (_, i) => `s-${i}`), [sections]);
  const current = useReadingSection(ids);
  const [manual, setManual] = useState<{ view: Mode; at: number } | null>(null);

  const ref = refs.find((r) => r.section === current) ?? null;
  const sectionView = views.find((v) => v.section === current) ?? null;
  // the diagram state of a section is the last one defined at or before it
  const stateIndex = stage ? Math.max(0, stage.states.reduce((k, s, i) => (s.section <= current ? i : k), 0)) : 0;
  const available: Mode[] = [...(stage ? (["diagram"] as const) : []), ...(sectionView ? (["view"] as const) : []), ...(files.length ? (["code"] as const) : [])];
  const auto: Mode = sectionView ? "view" : ref || !stage ? (files.length ? "code" : "diagram") : "diagram";
  // a view picked by hand holds until the reader reaches another section
  const mode = manual && manual.at === current && available.includes(manual.view) ? manual.view : auto;
  const lastCode = ref ?? refs.findLast((r) => r.section <= current) ?? refs[0] ?? null;
  const tabLabel: Record<Mode, string> = {
    diagram: `◇ ${labels.diagram}`,
    view: `▤ ${sectionView ? labels.view[sectionView.kind] : labels.view.tab}`,
    code: `</> ${labels.code}`,
  };

  return (
    <div className="stage">
      {available.length > 1 && (
        <div className="stage-tabs" role="tablist">
          {available.map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? "on" : ""} onClick={() => setManual({ view: m, at: current })}>
              {tabLabel[m]}
            </button>
          ))}
        </div>
      )}
      {mode === "view" && sectionView ? (
        <div className="stage-diagram stage-view" aria-live="polite">
          <SectionView view={sectionView} labels={labels.view} />
        </div>
      ) : mode === "diagram" && stage ? (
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
        <GuidedCode files={files} active={mode === "code" ? lastCode : null} labels={labels} />
      )}
    </div>
  );
}
