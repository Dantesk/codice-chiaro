"use client";

import type { ChartFigure } from "@/lib/content";

// fixed locale per page language: the same string at build time and in the browser (no hydration mismatch)
const fmtFor = (lang: string) => (v: number) => v.toLocaleString(lang === "en" ? "en-GB" : "it-IT", { maximumFractionDigits: 2 });

/** Bar or line chart with real values (from the article's sources), animated when it comes into view. */
export function ChartView({ fig, visible, lang }: { fig: ChartFigure; visible: boolean; lang: string }) {
  const fmt = fmtFor(lang);
  const max = Math.max(...fig.series.map((s) => s.value), 1e-9);
  if (fig.chart === "line") {
    const W = 860;
    const H = 300;
    const pad = { l: 40, r: 30, t: 30, b: 50 };
    const min = Math.min(0, ...fig.series.map((s) => s.value));
    const px = (i: number) => pad.l + (i / Math.max(1, fig.series.length - 1)) * (W - pad.l - pad.r);
    const py = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (H - pad.t - pad.b);
    const d = fig.series.map((s, i) => `${i ? "L" : "M"}${px(i)},${py(s.value)}`).join(" ");
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={fig.title}>
        {[0, 0.25, 0.5, 0.75, 1].map((k) => (
          <line key={k} x1={pad.l} x2={W - pad.r} y1={pad.t + k * (H - pad.t - pad.b)} y2={pad.t + k * (H - pad.t - pad.b)} className="chart-grid" />
        ))}
        <path d={d} className="chart-line" pathLength={1} style={{ strokeDashoffset: visible ? 0 : 1 }} />
        {fig.series.map((s, i) => (
          <g key={i}>
            <circle cx={px(i)} cy={py(s.value)} r={5} className="chart-dot" />
            <text x={px(i)} y={py(s.value) - 12} textAnchor="middle" className="chart-val">
              {fmt(s.value)}
              {fig.unit}
            </text>
            <text x={px(i)} y={H - 18} textAnchor="middle" className="chart-lab">
              {s.label}
            </text>
          </g>
        ))}
      </svg>
    );
  }
  return (
    <div className="bars" role="img" aria-label={fig.title}>
      {fig.series.map((s, i) => (
        <div key={i} className="bar-row">
          <span className="bar-label">{s.label}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: visible ? `${(s.value / max) * 100}%` : "0%", transitionDelay: `${i * 90}ms` }} />
          </span>
          <span className="bar-val">
            {fmt(s.value)}
            {fig.unit}
          </span>
        </div>
      ))}
    </div>
  );
}
