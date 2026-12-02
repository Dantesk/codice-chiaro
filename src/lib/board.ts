/*
 * Geometry of the circuit board (pure, deterministic): where each post-chip sits,
 * the copper trace that connects it to the central CPU, and decorative traces, vias and parts.
 * Units: world units on the XZ plane (Y is up).
 */

export type V2 = [number, number];

export interface ChipLayout {
  slug: string;
  track: "news" | "coding";
  x: number;
  z: number;
  size: number;
  /** Trace from the CPU pin to the chip pin (Manhattan routing with 45° bends). */
  path: V2[];
}

export const HUB = { x: 0, z: 0, size: 5.2 };
export const BOARD = { w: 64, h: 40 };

/** Small seeded PRNG so the board looks the same on every visit. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Route from a to b: straight, one 45° diagonal, straight. */
export function route(a: V2, b: V2): V2[] {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const adx = Math.abs(dx);
  const adz = Math.abs(dz);
  if (adx < 0.01 || adz < 0.01) return [a, b];
  const sx = Math.sign(dx);
  const sz = Math.sign(dz);
  if (adx >= adz) {
    const flat = (adx - adz) / 2;
    return [a, [a[0] + sx * flat, a[1]], [a[0] + sx * (flat + adz), b[1]], b];
  }
  const flat = (adz - adx) / 2;
  return [a, [a[0], a[1] + sz * flat], [b[0], a[1] + sz * (flat + adx)], b];
}

/** Slots on the board: AI & security on the left of the CPU, coding on the right. Nearest slots first. */
function slots(side: -1 | 1): V2[] {
  const out: V2[] = [];
  for (const col of [9.5, 15.5, 21.5]) for (const row of [-8, 0, 8]) out.push([side * col, row]);
  return out.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
}

export function layoutChips(posts: { slug: string; track: "news" | "coding" }[]): ChipLayout[] {
  const free = { news: slots(-1), coding: slots(1) };
  // the "news" side also takes overflow from coding and vice versa
  return posts.slice(0, 18).map((p, i) => {
    const pool = free[p.track].length ? free[p.track] : free[p.track === "news" ? "coding" : "news"];
    const [x, z] = pool.shift()!;
    const side = Math.sign(x) || 1;
    const size = 3.2;
    // pins: on the CPU side facing the chip, spread vertically so traces do not overlap
    const lane = ((i % 5) - 2) * 0.7;
    const start: V2 = [HUB.x + side * (HUB.size / 2 + 0.2), HUB.z + lane + Math.sign(z) * 0.6];
    const end: V2 = [x - side * (size / 2 + 0.2), z];
    const exit: V2 = [start[0] + side * 1.2, start[1]];
    return { slug: p.slug, track: p.track, x, z, size, path: [start, ...route(exit, end)] };
  });
}

export interface Decor {
  traces: V2[][];
  vias: V2[];
  parts: { x: number; z: number; w: number; d: number; rot: number; kind: "res" | "cap" | "ic" }[];
}

/** Decorative copper: random short traces with vias at the ends, and passive components. */
export function decor(chips: ChipLayout[], seed = 7): Decor {
  const r = rng(seed);
  const busy = (x: number, z: number, pad = 1.5) =>
    Math.abs(x - HUB.x) < HUB.size / 2 + pad + 1 && Math.abs(z - HUB.z) < HUB.size / 2 + pad + 1
      ? true
      : chips.some((c) => Math.abs(x - c.x) < c.size / 2 + pad && Math.abs(z - c.z) < c.size / 2 + pad);
  const traces: V2[][] = [];
  const vias: V2[] = [];
  for (let i = 0; i < 90; i++) {
    const a: V2 = [(r() - 0.5) * (BOARD.w - 4), (r() - 0.5) * (BOARD.h - 4)];
    const len = 2 + r() * 7;
    const ang = Math.floor(r() * 8) * (Math.PI / 4);
    const b: V2 = [a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len];
    if (busy(a[0], a[1]) || busy(b[0], b[1]) || Math.abs(b[0]) > BOARD.w / 2 - 1 || Math.abs(b[1]) > BOARD.h / 2 - 1) continue;
    traces.push([a, b]);
    vias.push(a, b);
  }
  const parts: Decor["parts"] = [];
  for (let i = 0; i < 140; i++) {
    const x = (r() - 0.5) * (BOARD.w - 3);
    const z = (r() - 0.5) * (BOARD.h - 3);
    if (busy(x, z, 0.8)) continue;
    const k = r();
    const kind = k < 0.5 ? "res" : k < 0.85 ? "cap" : "ic";
    parts.push({ x, z, w: kind === "ic" ? 1.4 : 0.6, d: kind === "ic" ? 0.9 : 0.3, rot: r() < 0.5 ? 0 : Math.PI / 2, kind });
  }
  return { traces, vias, parts };
}

/** Length of a polyline. */
export const pathLength = (p: V2[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);

/** Point at distance d along a polyline (clamped), with the direction of travel. */
export function pointAt(p: V2[], d: number): { x: number; z: number; dx: number; dz: number } {
  let left = Math.max(0, d);
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1];
    const [bx, bz] = p[i];
    const seg = Math.hypot(bx - ax, bz - az);
    if (left <= seg || i === p.length - 1) {
      const t = seg ? Math.min(1, left / seg) : 0;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: seg ? (bx - ax) / seg : 1, dz: seg ? (bz - az) / seg : 0 };
    }
    left -= seg;
  }
  return { x: p[0][0], z: p[0][1], dx: 1, dz: 0 };
}
