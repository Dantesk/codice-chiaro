"use client";

import type { SequenceFigure } from "@/lib/content";

/** Sequence diagram: lifelines and messages; the messages up to the current step are lit. */
export function SequenceView({ fig, step }: { fig: SequenceFigure; step: number }) {
  const W = 640;
  const col = W / fig.actors.length;
  const top = 64;
  const rowH = 58;
  const H = top + fig.messages.length * rowH + 30;
  const x = (id: string) => (fig.actors.findIndex((a) => a.id === id) + 0.5) * col;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="seq" role="img" aria-label={fig.title}>
      <defs>
        {["on", "off", "err"].map((k) => (
          <marker key={k} id={`arrow-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className={`seq-head ${k}`} />
          </marker>
        ))}
      </defs>
      {fig.actors.map((a, i) => (
        <g key={a.id}>
          <line x1={(i + 0.5) * col} x2={(i + 0.5) * col} y1={top - 8} y2={H - 10} className="seq-life" />
          <rect x={(i + 0.5) * col - col * 0.46} y={8} width={col * 0.92} height={40} rx={10} className="seq-actor" />
          <text x={(i + 0.5) * col} y={32} textAnchor="middle" className="seq-actor-label">
            {a.label}
          </text>
        </g>
      ))}
      {fig.messages.map((m, i) => {
        const y = top + 26 + i * rowH;
        const x1 = x(m.from);
        const x2 = x(m.to);
        const self = m.from === m.to;
        const state = i < step ? (i === step - 1 ? "now" : "done") : "todo";
        const err = m.kind === "error";
        const cls = `seq-msg ${state} ${m.kind ?? "call"}`;
        const marker = `url(#arrow-${state === "todo" ? "off" : err ? "err" : "on"})`;
        return (
          <g key={i} className={cls}>
            {self ? (
              <path d={`M${x1},${y - 10} h44 v20 h-40`} fill="none" markerEnd={marker} />
            ) : (
              <line x1={x1 + Math.sign(x2 - x1) * 4} x2={x2 - Math.sign(x2 - x1) * 6} y1={y} y2={y} markerEnd={marker} />
            )}
            <text x={self ? x1 + 52 : (x1 + x2) / 2} y={y - 8} textAnchor={self ? "start" : "middle"}>
              {m.label}
            </text>
            <text x={10} y={y + 4} className="seq-n">
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
