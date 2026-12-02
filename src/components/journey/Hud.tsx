"use client";

import { useEffect, useRef } from "react";
import type { Lang } from "@/lib/content";
import { t } from "@/lib/i18n";
import { DURATION, nav, STATIONS, useNav } from "@/lib/nav";
import { STATION_INFO } from "./info";

/** Where we are inside the computer and what is really happening there. */
export function Hud({ lang }: { lang: Lang }) {
  const phase = useNav((s) => s.phase);
  const mode = useNav((s) => s.mode);
  const name = useRef<HTMLSpanElement>(null);
  const step = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phase !== "journey" || mode !== "full") return;
    let raf = 0;
    const tick = () => {
      const s = nav.get();
      const u = Math.min(1, (performance.now() - s.since) / DURATION.journey.full);
      const st = STATIONS.find((x) => u >= x.from && u < x.to) ?? STATIONS[STATIONS.length - 1];
      const info = STATION_INFO[st.id];
      if (name.current) name.current.textContent = info.name;
      if (step.current) step.current.textContent = info.steps[0][lang];
      if (bar.current) bar.current.style.transform = `scaleX(${u})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, mode, lang]);
  const show = phase === "journey" && mode === "full";
  return (
    <div className="hud" data-show={show} aria-hidden>
      <div className="hud-line">
        <span ref={name} className="hud-name" />
        <span ref={step} className="hud-step" />
      </div>
      <div className="hud-track">
        <div ref={bar} className="hud-bar" />
        {STATIONS.map((s) => (
          <i key={s.id} style={{ left: `${s.from * 100}%` }} />
        ))}
      </div>
      <span className="hud-skip">{t(lang).skipAnim} · Esc</span>
    </div>
  );
}
