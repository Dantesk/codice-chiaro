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
  break: { full: 900, short: 750 },
  journey: { full: 7200, short: 1000 },
  assemble: { full: 1100, short: 1000 },
};

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* The stations of the full journey, as fractions of the journey phase. */
export const STATIONS = [
  { id: "screen", from: 0, to: 0.21 },
  { id: "hdmi", from: 0.21, to: 0.35 },
  { id: "ram", from: 0.35, to: 0.6 },
  { id: "cpu", from: 0.6, to: 0.85 },
  { id: "aes", from: 0.85, to: 0.94 },
  { id: "return", from: 0.94, to: 1 },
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
    // one vanishing point for the whole page: the center of the screen. Pushing a piece back in Z
    // around that origin makes it slide towards the center by itself, with correct perspective.
    el.style.setProperty("--ox", `${(cx - r.left).toFixed(0)}px`);
    el.style.setProperty("--oy", `${(cy - r.top).toFixed(0)}px`);
    el.style.setProperty("--dx", "0px");
    el.style.setProperty("--dy", "0px");
    el.style.setProperty("--rot", `${((Math.random() - 0.5) * 24).toFixed(1)}deg`);
    // depth: every piece tilts and sinks into the screen
    el.style.setProperty("--rx", `${((dy / cy) * 14 + (Math.random() - 0.5) * 8).toFixed(1)}deg`);
    el.style.setProperty("--ry", `${((-dx / cx) * 14 + (Math.random() - 0.5) * 8).toFixed(1)}deg`);
    el.style.setProperty("--tz", `${-(900 + Math.random() * 500).toFixed(0)}px`);
    el.style.setProperty("--delay", `${Math.round((Math.hypot(dx, dy) / Math.hypot(cx, cy)) * 260 + Math.random() * 120)}ms`);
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
    el.style.setProperty("--ox", `${(cx - r.left).toFixed(0)}px`);
    el.style.setProperty("--oy", `${(cy - r.top).toFixed(0)}px`);
    el.style.setProperty("--dx", "0px");
    el.style.setProperty("--dy", "0px");
    el.style.setProperty("--rot", `${((Math.random() - 0.5) * 10).toFixed(1)}deg`);
    // the new page comes up from the depth of the screen
    el.style.setProperty("--rx", `${((dy / cy) * 8).toFixed(1)}deg`);
    el.style.setProperty("--ry", `${((-dx / cx) * 8).toFixed(1)}deg`);
    el.style.setProperty("--tz", `${-(600 + d * 300).toFixed(0)}px`);
    el.style.setProperty("--delay", `${Math.round(d * 260 + Math.random() * 120)}ms`);
  });
  root.dataset.fx = "assemble";
}

/* ---------- language switch: the words decode into the other language, in place ---------- */

const GLYPHS = "01<>/{}[]#$%&*+=?ABCDEF0123456789";

/** Visible text nodes, in document order (same template in both languages, so they line up). */
export function visibleTextNodes(): Text[] {
  const out: Text[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || !n.nodeValue?.trim() || p.closest("script, style, .journey, .hud, pre, .guided, .snippet")) return NodeFilter.FILTER_REJECT;
      const r = p.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight && r.width > 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  while (walker.nextNode()) out.push(walker.currentNode as Text);
  return out;
}

/** Old texts kept across the language switch (the [lang] layout is recreated, so this lives outside React). */
let pendingMorph: string[] | null = null;
export const setPendingMorph = (t: string[] | null) => {
  pendingMorph = t;
};
export const takePendingMorph = () => {
  const t = pendingMorph;
  pendingMorph = null;
  return t;
};

/**
 * Morphs every visible text from the old language to the new one: letters scramble and resolve left to right.
 * At the end each node holds exactly the text React rendered.
 */
export function morphText(oldTexts: string[], duration = 900) {
  if (reducedMotion()) return;
  const nodes = visibleTextNodes();
  const finals = nodes.map((n) => n.nodeValue ?? "");
  const start = performance.now();
  const tick = () => {
    const p = Math.min(1, (performance.now() - start) / duration);
    nodes.forEach((n, i) => {
      const to = finals[i];
      const from = oldTexts[i] ?? "";
      const len = Math.max(to.length, Math.round(from.length + (to.length - from.length) * p));
      let s = "";
      for (let j = 0; j < len; j++) {
        // each character resolves at its own moment, left to right with some jitter
        const at = (j / Math.max(1, len)) * 0.7 + ((j * 7919) % 13) / 13 * 0.3;
        if (p >= at) s += to[j] ?? "";
        else if (p < at * 0.45 && from[j]) s += from[j];
        else s += to[j] === " " ? " " : GLYPHS[(j * 31 + Math.floor(performance.now() / 40)) % GLYPHS.length];
      }
      n.nodeValue = p >= 1 ? to : s;
    });
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Quick transition, part 1: every piece spirals into the center of the screen (the black hole). */
export function swallow(root: HTMLElement | null) {
  if (!root) return;
  const cx = innerWidth / 2;
  const cy = innerHeight / 2;
  pieces(root).forEach((el) => {
    el.dataset.p = "1";
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const d = Math.min(1.2, Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy) / Math.hypot(cx, cy));
    // rotating around the screen center, pieces travel along a spiral as they shrink into it
    el.style.setProperty("--ox", `${(cx - r.left).toFixed(0)}px`);
    el.style.setProperty("--oy", `${(cy - r.top).toFixed(0)}px`);
    el.style.setProperty("--spin", `${(200 + Math.random() * 120).toFixed(0)}deg`);
    el.style.setProperty("--delay", `${Math.round((1.2 - d) * 160 + Math.random() * 90)}ms`);
  });
  root.dataset.fx = "swallow";
}

/** Quick transition, part 2: the new page rises from below, the lower pieces first. */
export function rise(root: HTMLElement | null) {
  if (!root) return;
  pieces(root).forEach((el) => {
    el.dataset.p = "1";
    const r = el.getBoundingClientRect();
    const fromBottom = 1 - Math.min(1, Math.max(0, r.top / innerHeight));
    el.style.setProperty("--ox", "50%");
    el.style.setProperty("--oy", "100%");
    el.style.setProperty("--delay", `${Math.round(fromBottom * 280 + Math.random() * 80)}ms`);
  });
  root.dataset.fx = "rise";
}
