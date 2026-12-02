"use client";

import { useSyncExternalStore } from "react";

/*
 * Navigation "director": the page turns into data, the camera rides the copper trace as current,
 * the destination chip opens and the new page decodes out of it.
 */

export type Phase = "idle" | "dissolve" | "travel" | "open";

export interface NavState {
  phase: Phase;
  /** Slug of the post on screen (null = board). */
  current: string | null;
  /** Destination during a transition. */
  target: string | null;
  from: string | null;
  /** performance.now() when the phase started. */
  since: number;
  /** Chip highlighted by the pointer or by the list. */
  hover: string | null;
  /** Particles sampled from the page text (screen coordinates), consumed by the 3D world. */
  burst: { x: number; y: number }[] | null;
  href: string | null;
  /** Id of the current transition (changes once per navigation). */
  run: number;
}

let state: NavState = { phase: "idle", current: null, target: null, from: null, since: 0, hover: null, burst: null, href: null, run: 0 };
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

export const DURATION = { dissolve: 450, travel: 1350, open: 650 };

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Samples points inside the visible text of the page, so the page can dissolve into particles. */
export function sampleText(root: Element | null, max = 2600): { x: number; y: number }[] {
  if (!root) return [];
  const rects: DOMRect[] = [];
  root.querySelectorAll("h1, h2, h3, p, li, pre, a, span[data-decode]").forEach((el) => {
    for (const r of el.getClientRects()) if (r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < window.innerHeight) rects.push(r);
  });
  const area = rects.reduce((a, r) => a + r.width * r.height, 0);
  if (!area) return [];
  const out: { x: number; y: number }[] = [];
  for (const r of rects) {
    const n = Math.round((r.width * r.height * max) / area);
    for (let i = 0; i < n; i++) out.push({ x: r.left + Math.random() * r.width, y: r.top + Math.random() * r.height });
  }
  return out.slice(0, max);
}
