"use client";

import { useEffect, useState } from "react";

const GLYPHS = "01<>/{}[]#$%&*+=?ABCDEF0123456789";

/** The text "decodes" out of random bits, as if it was just received from the circuit. */
export function Decode({ text, duration = 700 }: { text: string; duration?: number }) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / duration);
      const fixed = Math.floor(p * text.length);
      setShown(
        text
          .split("")
          .map((c, i) => (i < fixed || c === " " ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join(""),
      );
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, duration]);
  return (
    <span data-decode aria-label={text}>
      <span aria-hidden>{shown}</span>
    </span>
  );
}
