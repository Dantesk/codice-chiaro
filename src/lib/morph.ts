"use client";

/* Language switch: the words on screen decode into the other language, in place. */

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
