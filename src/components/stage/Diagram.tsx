"use client";

import { useEffect, useMemo, useRef } from "react";
import type { FlowKind, Stage, StageStatus } from "@/lib/content";
import { ICON_TOP, IsoIcon, P, type Look } from "./iso";

/* One state of the isometric stage: components, links, what travels on them, badges. */

const CELL = 215;
const grid = (x: number, y: number): [number, number] => P(x * CELL, y * CELL);

/* Mid tones that read on paper and on the dark page: slate, sage, stone, clay, ochre; green is the accent. */
const SLATE = "#6f7d89";
const GRAPHITE = "#5a636b";
const SAGE = "#5f8a78";
const TEAL = "#4d7d8a";
const STONE = "#8c8473";
const CLAY = "#a5604a";
const OCHRE = "#c0913a";
const GREEN = "#2f9469";
const RED = "#c04f3d";
const BASE: Record<string, string> = {
  server: SLATE,
  api: SAGE,
  database: TEAL,
  cache: "#6a8d9c",
  queue: STONE,
  app: GRAPHITE,
  browser: GRAPHITE,
  phone: GRAPHITE,
  cloud: "#9aa4ab",
  gateway: "#6c877b",
  firewall: CLAY,
  user: "#7e8c98",
  attacker: RED,
  agent: GREEN,
  terminal: GRAPHITE,
  file: TEAL,
  package: SAGE,
  repo: "#66707a",
  lock: "#848a90",
  key: OCHRE,
  shield: GREEN,
  secret: GRAPHITE,
  vm: SLATE,
  container: TEAL,
  ci: "#66707a",
};
const STATUS_COLOR: Partial<Record<StageStatus, string>> = { danger: RED, safe: GREEN, ok: "#3f8a7a" };
const FLOW_COLOR: Record<FlowKind, string> = { request: GREEN, data: GREEN, response: "#6b7f99", attack: RED, blocked: RED, leak: OCHRE };
const TONE: Record<string, string> = { info: "#4f7f9e", ok: GREEN, danger: RED, warn: OCHRE };
/* lights and screen accents on the drawings */
const GLOW = { normal: "#4fbf90", danger: "#e07a66", safe: "#6fd69a" };

type Pt = [number, number];

/** Isometric L-shaped route between two cells (along the x axis first, then y). */
function route(a: { x: number; y: number }, b: { x: number; y: number }): Pt[] {
  if (a.x === b.x || a.y === b.y) return [grid(a.x, a.y), grid(b.x, b.y)];
  return [grid(a.x, a.y), grid(b.x, a.y), grid(b.x, b.y)];
}
const pathD = (p: Pt[]) => p.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
function pointAt(p: Pt[], t: number): Pt {
  const lens = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
  let d = lens.reduce((s, l) => s + l, 0) * t;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i]) {
      const k = lens[i] ? d / lens[i] : 0;
      return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k];
    }
    d -= lens[i];
  }
  return p[p.length - 1];
}
const length = (p: Pt[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);

const tagSize = (text: string, sub?: string): [number, number] => [Math.max(text.length * 10.4, (sub?.length ?? 0) * 8.2) + 26, sub ? 50 : 32];

/** Places labels without overlaps: each one tries its candidate positions in order and is dropped if none is free. */
type Box = [number, number, number, number];
const hit = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
function place(taken: Box[], w: number, h: number, candidates: Pt[]): Pt | null {
  for (const [x, y] of candidates) {
    const b: Box = [x - w / 2 - 4, y - h / 2 - 3, x + w / 2 + 4, y + h / 2 + 3];
    if (!taken.some((t) => hit(t, b))) {
      taken.push(b);
      return [x, y];
    }
  }
  return null;
}

function Tag({ x, y, text, color, sub, strong }: { x: number; y: number; text: string; color: string; sub?: string; strong?: boolean }) {
  const [w, h] = tagSize(text, sub);
  return (
    <g transform={`translate(${x},${y})`} className="iso-tag">
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={3} stroke={color} strokeWidth={strong ? 1.6 : 1} className={strong ? "strong" : undefined} />
      <text y={sub ? -4 : 6} textAnchor="middle" fontSize={18} fontWeight={600}>
        {text}
      </text>
      {sub && (
        <text y={16} textAnchor="middle" fontSize={14} className="sub">
          {sub}
        </text>
      )}
    </g>
  );
}

export function Diagram({ stage, stateIndex, className }: { stage: Stage; stateIndex: number; className?: string }) {
  const state = stage.states[Math.max(0, Math.min(stage.states.length - 1, stateIndex))];
  const byId = useMemo(() => new Map(stage.components.map((c) => [c.id, c])), [stage]);
  const routes = useMemo(() => new Map(stage.links.map((l) => [l.id, route(byId.get(l.from)!, byId.get(l.to)!)])), [stage, byId]);
  /** Bounds of a set of components (with their labels and badges) and of the routes between them. */
  const bounds = useMemo(
    () => (ids: Set<string> | null) => {
      const xs: number[] = [];
      const ys: number[] = [];
      stage.components
        .filter((c) => !ids || ids.has(c.id))
        .forEach((c) => {
          const [x, y] = grid(c.x, c.y);
          xs.push(x - 150, x + 150);
          ys.push(y - (ICON_TOP[c.kind] ?? 60) - 80, y + 84);
        });
      stage.links
        .filter((l) => !ids || (ids.has(l.from) && ids.has(l.to)))
        .forEach((l) => routes.get(l.id)!.forEach(([x, y]) => (xs.push(x - 20, x + 20), ys.push(y - 20, y + 20))));
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
    },
    [stage, routes],
  );
  const full = useMemo(() => bounds(null), [bounds]);
  // the camera frames what this state is about: components with a status, a badge or a flow
  const target = useMemo(() => {
    if (!state) return full;
    const ids = new Set<string>();
    (state.status ?? []).filter((x) => x.status !== "dim" && x.status !== "idle").forEach((x) => ids.add(x.id));
    (state.badges ?? []).forEach((x) => ids.add(x.on));
    (state.flows ?? []).forEach((f) => {
      const l = stage.links.find((k) => k.id === f.link);
      if (l) ids.add(l.from).add(l.to);
    });
    if (ids.size < 2 || ids.size >= stage.components.length - 1) return full;
    const [x0, y0, x1, y1] = bounds(ids);
    // never closer than 72% of the whole picture, keep the same aspect ratio as the full view
    const fw = full[2] - full[0];
    const fh = full[3] - full[1];
    const k = Math.min(1, Math.max(0.72, (x1 - x0) / fw, (y1 - y0) / fh));
    const w = fw * k;
    const h = fh * k;
    const cx = Math.min(full[2] - w / 2, Math.max(full[0] + w / 2, (x0 + x1) / 2));
    const cy = Math.min(full[3] - h / 2, Math.max(full[1] + h / 2, (y0 + y1) / 2));
    return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2] as const;
  }, [state, stage, full, bounds]);
  const svg = useRef<SVGSVGElement>(null);
  const cam = useRef<readonly number[] | null>(null);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const from = cam.current ?? target;
    const set = (v: readonly number[]) => {
      cam.current = v;
      el.setAttribute("viewBox", `${v[0].toFixed(1)} ${v[1].toFixed(1)} ${(v[2] - v[0]).toFixed(1)} ${(v[3] - v[1]).toFixed(1)}`);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return set(target);
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 900);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      set(from.map((v, i) => v + (target[i] - v) * e));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  const view = `${full[0].toFixed(0)} ${full[1].toFixed(0)} ${(full[2] - full[0]).toFixed(0)} ${(full[3] - full[1]).toFixed(0)}`;
  if (!state) return null;
  const status = new Map((state.status ?? []).map((s) => [s.id, s.status]));
  const flows = state.flows ?? [];
  const activeLinks = new Set(flows.map((f) => f.link));
  const detail = (d?: string) => (d && d.length > 26 ? `${d.slice(0, 25)}…` : d);

  /* label layout: component labels first (fixed), then badges and flow labels where there is room;
     what does not fit is not drawn, the caption carries it */
  const taken: Box[] = stage.components.map((c) => {
    const [x, y] = grid(c.x, c.y);
    const [w, h] = tagSize(c.label, detail(c.detail));
    return [x - w / 2 - 4, y + 52 - h / 2, x + w / 2 + 4, y + 52 + h / 2] as Box;
  });
  // the drawings themselves are obstacles too
  stage.components.forEach((c) => {
    const [x, y] = grid(c.x, c.y);
    taken.push([x - 46, y - (ICON_TOP[c.kind] ?? 60), x + 46, y + 22]);
  });
  // labels stay inside the frame of the camera, also when they move aside to avoid another one
  const inFrame = (w: number) => ([x, y]: Pt): Pt => [Math.min(target[2] - w / 2 - 6, Math.max(target[0] + w / 2 + 6, x)), y];
  const tags: { key: string; x: number; y: number; text: string; color: string }[] = [];
  const perComp = new Map<string, number>();
  for (const [i, b] of (state.badges ?? []).entries()) {
    const n = perComp.get(b.on) ?? 0;
    const c = byId.get(b.on);
    if (!c || n >= 2 || tags.length >= 5) continue;
    const [x, y] = grid(c.x, c.y);
    const top = y - (ICON_TOP[c.kind] ?? 60) - 22;
    const [w, h] = tagSize(b.text);
    const at = place(taken, w, h, [[x, top], [x, top - 36], [x + w / 2 + 30, top + 10], [x - w / 2 - 30, top + 10], [x, top - 72]].filter(([, ty]) => ty - h / 2 >= target[1] + 4).map((p) => inFrame(w)(p as Pt)));
    if (at) {
      perComp.set(b.on, n + 1);
      tags.push({ key: `b${i}`, x: at[0], y: at[1], text: b.text, color: TONE[b.tone ?? "info"] });
    }
  }
  for (const [i, f] of flows.entries()) {
    if (!f.label) continue;
    const r = routes.get(f.link)!;
    const [w, h] = tagSize(f.label);
    const ts = f.kind === "blocked" ? [0.35, 0.25, 0.45] : [0.5, 0.35, 0.65, 0.25, 0.75];
    const at = place(
      taken,
      w,
      h,
      ts.flatMap((t) => {
        const [x, y] = pointAt(r, Boolean(f.reverse) ? 1 - t : t);
        return ([[x, y - 24], [x, y + 24]] as Pt[]).map(inFrame(w));
      }),
    );
    if (at) tags.push({ key: `f${i}`, x: at[0], y: at[1], text: f.label, color: FLOW_COLOR[f.kind] });
  }
  const order = stage.components.toSorted((a, b) => a.x + a.y - (b.x + b.y));

  return (
    <svg ref={svg} viewBox={view} className={`iso ${className ?? ""}`} role="img" aria-label={`${stage.title}: ${state.caption}`}>
      {/* ground grid */}
      <g>
        {stage.components.map((c) => {
          const [x, y] = grid(c.x, c.y);
          const d = [P(-60, -60), P(60, -60), P(60, 60), P(-60, 60)].map(([a, b]) => `${(x + a).toFixed(1)},${(y + b).toFixed(1)}`).join(" ");
          return <polygon key={c.id} points={d} className="iso-ground" />;
        })}
      </g>

      {/* links: idle tracks, then the active ones */}
      {stage.links.map((l) => (
        <path key={l.id} d={pathD(routes.get(l.id)!)} fill="none" className={activeLinks.has(l.id) ? "iso-track on" : "iso-track"} strokeWidth={activeLinks.has(l.id) ? 4 : 3} strokeLinejoin="round" />
      ))}
      {flows.map((f, i) => {
        const r = routes.get(f.link)!;
        const col = FLOW_COLOR[f.kind];
        const d = pathD(r);
        const dur = Math.max(1.2, length(r) / 150);
        const blocked = f.kind === "blocked";
        const back = Boolean(f.reverse);
        const kp = blocked ? (back ? "1;0.45" : "0;0.55") : back ? "1;0" : "0;1";
        const stop = pointAt(r, back ? 0.4 : 0.6);
        return (
          <g key={`${state.section}-${i}`} className="iso-flow">
            <path d={d} fill="none" stroke={col} strokeWidth={3} strokeLinejoin="round" strokeDasharray="10 12" className="iso-dash" style={{ animationDirection: back ? "reverse" : "normal" }} opacity={0.75} />
            {/* negative start: before its first cycle a dot would sit at the origin of the drawing */}
            {(blocked ? [0] : [0, 1, 2]).map((k) => (
              <g key={k}>
                {f.kind === "leak" ? <rect x={-6} y={-7} width={12} height={14} rx={2} fill={col} /> : <circle r={f.kind === "attack" || blocked ? 7 : 5.5} fill={col} />}
                <animateMotion dur={`${blocked ? 1.6 : dur}s`} repeatCount="indefinite" path={d} keyPoints={kp} keyTimes="0;1" calcMode="linear" begin={`${-(k * dur) / 3}s`} />
              </g>
            ))}
            {blocked && (
              <g transform={`translate(${stop[0]},${stop[1] - 10})`}>
                <path d="M0,-22 L14,-17 Q14,-2 0,6 Q-14,-2 -14,-17 Z" fill={GREEN} stroke="#fff" strokeOpacity={0.7} />
                <path d="M-5,-9 L5,1 M5,-9 L-5,1" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />
              </g>
            )}
          </g>
        );
      })}

      {/* components, back to front */}
      {order.map((c) => {
        const [x, y] = grid(c.x, c.y);
        const st = status.get(c.id) ?? "idle";
        const base = STATUS_COLOR[st] ?? BASE[c.kind] ?? SLATE;
        const look: Look = { c: base, glow: st === "danger" ? GLOW.danger : st === "safe" ? GLOW.safe : GLOW.normal };
        const ring = st === "active" || st === "busy" ? GREEN : st === "danger" ? RED : st === "safe" ? GREEN : null;
        return (
          <g key={c.id} transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`} className={`iso-node ${st}`} opacity={st === "dim" ? 0.35 : 1}>
            <ellipse cx={0} cy={6} rx={46} ry={23} className="iso-shadow" />
            {ring && <ellipse cx={0} cy={4} rx={54} ry={27} fill="none" stroke={ring} strokeWidth={2.5} className={st === "busy" ? "iso-busy" : "iso-ring"} />}
            <IsoIcon kind={c.kind} look={look} />
            <Tag x={0} y={52} text={c.label} sub={detail(c.detail)} color={ring ?? "#8a8f94"} strong={Boolean(ring)} />
          </g>
        );
      })}

      {/* notes and flow labels on top of everything, placed without overlaps */}
      {tags.map((t) => (
        <Tag key={`${state.section}-${t.key}`} x={t.x} y={t.y} text={t.text} color={t.color} strong />
      ))}
    </svg>
  );
}
