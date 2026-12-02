"use client";

import { useSyncExternalStore } from "react";

/*
 * Transition director. On navigation the page breaks into pieces that turn into particles, the camera enters the
 * monitor, rides the HDMI cable into the computer (RAM → CPU → AES), comes back and the new page materializes.
 */

export type Phase = "idle" | "break" | "journey" | "assemble";
export type Mode = "full" | "short";

export interface NavState {
  phase: Phase;
  mode: Mode;
  since: number;
  /** id of the transition (changes once per navigation) */
  run: number;
  href: string | null;
  /** particles sampled from the page that breaks (screen px + color) */
  burst: Piece[] | null;
  /** particles where the new page will appear */
  target: Piece[] | null;
}

export interface Piece {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
}

let state: NavState = { phase: "idle", mode: "short", since: 0, run: 0, href: null, burst: null, target: null };
const listeners = new Set<() => void>();

export const nav = {
  get: () => state,
  set(patch: Partial<NavState>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useNav<T>(select: (s: NavState) => T): T {
  return useSyncExternalStore(nav.subscribe, () => select(state), () => select(state));
}

export const DURATION = {
  break: { full: 520, short: 380 },
  journey: { full: 3100, short: 520 },
  assemble: { full: 750, short: 550 },
};

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* The stations of the full journey, as fractions of the journey phase. */
export const STATIONS = [
  { id: "screen", from: 0, to: 0.13 },
  { id: "hdmi", from: 0.13, to: 0.29 },
  { id: "ram", from: 0.29, to: 0.52 },
  { id: "cpu", from: 0.52, to: 0.73 },
  { id: "aes", from: 0.73, to: 0.88 },
  { id: "return", from: 0.88, to: 1 },
] as const;
export type StationId = (typeof STATIONS)[number]["id"];

/** Visible blocks of the page that can break apart (cards, headings, paragraphs, code, images). */
export const PIECE_SELECTOR = "[data-piece], main h1, main h2, main h3, main p, main li, main pre, main img, main .card";

const parseColor = (c: string) => {
  const m = c.match(/\d+(\.\d+)?/g);
  return m ? m.slice(0, 3).map((v) => Number(v) / 255) : [0.85, 0.87, 0.95];
};

/** Samples particles from the visible page: more particles where there is more content, colored like the text. */
export function samplePieces(max: number): Piece[] {
  const main = document.querySelector("main");
  const els = (main ? pieces(main) : []).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 6 && r.height > 6 && r.bottom > 0 && r.top < window.innerHeight;
  });
  const rects = els.map((el) => ({ r: el.getBoundingClientRect(), c: parseColor(getComputedStyle(el).color) }));
  const area = rects.reduce((a, x) => a + Math.min(x.r.width * x.r.height, innerWidth * innerHeight), 0);
  if (!area) return [];
  const out: Piece[] = [];
  for (const { r, c } of rects) {
    const top = Math.max(0, r.top);
    const bottom = Math.min(innerHeight, r.bottom);
    const n = Math.round((r.width * (bottom - top) * max) / area);
    for (let i = 0; i < n; i++) out.push({ x: r.left + Math.random() * r.width, y: top + Math.random() * (bottom - top), r: c[0], g: c[1], b: c[2] });
  }
  return out.slice(0, max);
}

/** Top-level pieces only (a card moves as one piece, not its title and text separately). */
function pieces(root: HTMLElement): HTMLElement[] {
  const all = [...root.querySelectorAll<HTMLElement>(PIECE_SELECTOR)];
  const set = new Set(all);
  return all.filter((el) => {
    for (let p = el.parentElement; p && p !== root; p = p.parentElement) if (set.has(p)) return false;
    return true;
  });
}

/** Gives every visible piece a random direction and delay, then breaks the page apart (CSS does the motion). */
export function shatter(root: HTMLElement | null) {
  if (!root) return;
  const cx = innerWidth / 2;
  const cy = innerHeight / 2;
  pieces(root).forEach((el) => {
    el.dataset.p = "1";
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const dx = r.left + r.width / 2 - cx;
    const dy = r.top + r.height / 2 - cy;
    // pieces are sucked towards the center of the screen (into the monitor), with a bit of spin
    el.style.setProperty("--dx", `${(-dx * (0.6 + Math.random() * 0.3)).toFixed(0)}px`);
    el.style.setProperty("--dy", `${(-dy * (0.6 + Math.random() * 0.3)).toFixed(0)}px`);
    el.style.setProperty("--rot", `${((Math.random() - 0.5) * 24).toFixed(1)}deg`);
    // depth: every piece tilts and sinks into the screen
    el.style.setProperty("--rx", `${((dy / cy) * 35 + (Math.random() - 0.5) * 20).toFixed(1)}deg`);
    el.style.setProperty("--ry", `${((-dx / cx) * 35 + (Math.random() - 0.5) * 20).toFixed(1)}deg`);
    el.style.setProperty("--tz", `${-(500 + Math.random() * 700).toFixed(0)}px`);
    el.style.setProperty("--delay", `${Math.round(Math.random() * 180 + (Math.hypot(dx, dy) / Math.hypot(cx, cy)) * 120)}ms`);
  });
  root.dataset.fx = "shatter";
}

/** The new page assembles from the center outwards. */
export function assemble(root: HTMLElement | null) {
  if (!root) return;
  const cx = innerWidth / 2;
  const cy = innerHeight / 2;
  pieces(root).forEach((el) => {
    el.dataset.p = "1";
    const r = el.getBoundingClientRect();
    const dx = r.left + r.width / 2 - cx;
    const dy = r.top + r.height / 2 - cy;
    const d = Math.min(1.2, Math.hypot(dx, dy) / Math.hypot(cx, cy));
    el.style.setProperty("--dx", `${(-dx * 0.35).toFixed(0)}px`);
    el.style.setProperty("--dy", `${(-dy * 0.35).toFixed(0)}px`);
    el.style.setProperty("--rot", `${((Math.random() - 0.5) * 10).toFixed(1)}deg`);
    // the new page comes up from the depth of the screen
    el.style.setProperty("--rx", `${((dy / cy) * 18).toFixed(1)}deg`);
    el.style.setProperty("--ry", `${((-dx / cx) * 18).toFixed(1)}deg`);
    el.style.setProperty("--tz", `${-(380 + d * 420).toFixed(0)}px`);
    el.style.setProperty("--delay", `${Math.round(d * 260 + Math.random() * 120)}ms`);
  });
  root.dataset.fx = "assemble";
}
