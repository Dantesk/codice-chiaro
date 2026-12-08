"use client";

import type { SequenceFigure } from "@/lib/content";

/*
 * Sequence diagram: lifelines and messages; the messages up to the current step are lit.
 * The layout measures its text: actor names wrap on two lines (and shrink if needed) inside their box,
 * message labels wrap and are kept inside the drawing, and rows grow with their text, so nothing overflows
 * on narrow screens.
 */

const ACTOR_FONT = 13.5;
const MSG_FONT = 13;
// average glyph widths (em): Inter semibold for actor names, the mono font for messages
const SANS_EM = 0.56;
const MONO_EM = 0.6;
const PAD = 8;

/** Splits text into lines no wider than `max` characters (long words are cut with an ellipsis). */
function wrap(text: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (next.length <= max) cur = next;
    else {
      if (cur) out.push(cur);
      cur = word.length > max ? `${word.slice(0, max - 1)}…` : word;
    }
  }
  if (cur) out.push(cur);
  if (out.length > lines) {
    const kept = out.slice(0, lines);
    const last = kept[lines - 1];
    kept[lines - 1] = last.length >= max ? `${last.slice(0, max - 1)}…` : `${last}…`;
    return kept;
  }
  return out;
}

/** Positions of actors and messages, measured from their text. */
function layout(fig: SequenceFigure) {
  const n = fig.actors.length;
  // at least ~124 units per actor: on a phone the drawing scales down instead of squeezing the boxes
  const W = Math.max(640, n * 124);
  const col = W / n;
  const boxW = col * 0.92;

  // actor names: two lines at most; if a word still does not fit, the font shrinks
  const actors = fig.actors.map((a) => {
    let size = ACTOR_FONT;
    let lines = wrap(a.label, Math.floor((boxW - 12) / (size * SANS_EM)), 2);
    while (size > 10.5 && lines.some((l) => l.endsWith("…"))) {
      size -= 0.5;
      lines = wrap(a.label, Math.floor((boxW - 12) / (size * SANS_EM)), 2);
    }
    return { ...a, size, lines };
  });
  const boxH = actors.some((a) => a.lines.length > 1) ? 50 : 40;
  const top = boxH + 24;

  // messages: up to 2 lines, as wide as the drawing allows, kept inside it
  const charW = MSG_FONT * MONO_EM;
  const x = (id: string) => (fig.actors.findIndex((a) => a.id === id) + 0.5) * col;
  const msgs: { m: SequenceFigure["messages"][number]; i: number; x1: number; x2: number; self: boolean; lines: string[]; tx: number; anchor: "start" | "middle" | "end"; y: number }[] = [];
  let y = top + 26;
  for (const [i, m] of fig.messages.entries()) {
    const x1 = x(m.from);
    const x2 = x(m.to);
    const self = m.from === m.to;
    const maxW = self ? Math.max(W - (x1 + 52) - PAD, x1 - 10 - PAD) : Math.max(Math.abs(x2 - x1) + col * 0.6, W * 0.5);
    const lines = wrap(m.label, Math.max(12, Math.floor(maxW / charW)), 2);
    const w = Math.max(...lines.map((l) => l.length)) * charW;
    // self messages: text after the loop, or before it when there is no room on the right
    const selfRight = x1 + 52 + w <= W - PAD;
    const tx = self ? (selfRight ? x1 + 52 : x1 - 10) : Math.min(W - PAD - w / 2, Math.max(PAD + 18 + w / 2, (x1 + x2) / 2));
    const anchor = self ? (selfRight ? "start" : "end") : "middle";
    const rowY = y + (lines.length - 1) * 15;
    msgs.push({ m, i, x1, x2, self, lines, tx, anchor, y: rowY });
    y = rowY + 58;
  }
  return { W, H: y - 58 + 40, col, boxW, boxH, top, actors, msgs };
}

export function SequenceView({ fig, step }: { fig: SequenceFigure; step: number }) {
  const { W, H, col, boxW, boxH, top, actors, msgs } = layout(fig);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="seq" role="img" aria-label={fig.title}>
      <defs>
        {["on", "off", "err"].map((k) => (
          <marker key={k} id={`arrow-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className={`seq-head ${k}`} />
          </marker>
        ))}
      </defs>
      {actors.map((a, i) => {
        const cx = (i + 0.5) * col;
        const first = 8 + boxH / 2 + 5 - ((a.lines.length - 1) * (a.size + 2)) / 2;
        return (
          <g key={a.id}>
            <line x1={cx} x2={cx} y1={top - 8} y2={H - 10} className="seq-life" />
            <rect x={cx - boxW / 2} y={8} width={boxW} height={boxH} rx={10} className="seq-actor" />
            <text x={cx} y={first} textAnchor="middle" className="seq-actor-label" style={{ fontSize: a.size }}>
              {a.lines.map((l, k) => (
                <tspan key={k} x={cx} dy={k ? a.size + 2 : 0}>
                  {l}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
      {msgs.map(({ m, i, x1, x2, self, lines, tx, anchor, y: my }) => {
        const state = i < step ? (i === step - 1 ? "now" : "done") : "todo";
        const err = m.kind === "error";
        const cls = `seq-msg ${state} ${m.kind ?? "call"}`;
        const marker = `url(#arrow-${state === "todo" ? "off" : err ? "err" : "on"})`;
        return (
          <g key={i} className={cls}>
            {self ? (
              <path d={`M${x1},${my - 10} h44 v20 h-40`} fill="none" markerEnd={marker} />
            ) : (
              <line x1={x1 + Math.sign(x2 - x1) * 4} x2={x2 - Math.sign(x2 - x1) * 6} y1={my} y2={my} markerEnd={marker} />
            )}
            <text x={tx} y={my - 8 - (lines.length - 1) * 15} textAnchor={anchor}>
              {lines.map((l, k) => (
                <tspan key={k} x={tx} dy={k ? 15 : 0}>
                  {l}
                </tspan>
              ))}
            </text>
            <text x={6} y={my + 4} className="seq-n">
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
