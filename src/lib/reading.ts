"use client";

import { useEffect, useState } from "react";

/** Height of the reading line, as a share of the viewport: the section crossing it is the one being read. */
const READING_LINE = 0.35;

/**
 * The section being read, shared by the reading bar and the stage so they always agree.
 * Computed from the positions on every scroll frame (not from intersection events, which can be skipped on fast
 * scrolls or jumps): the last section whose top has passed the reading line. At the end of the page the last
 * sections may never reach the line, so there the last section that started on screen wins.
 */
export function useReadingSection(ids: string[]): number {
  const [current, setCurrent] = useState(0);
  const key = ids.join("|");

  useEffect(() => {
    const els = key.split("|").map((id) => document.getElementById(id));
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = innerHeight * READING_LINE;
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      let k = 0;
      els.forEach((el, i) => {
        if (!el) return;
        const top = el.getBoundingClientRect().top;
        if (top <= line || (atEnd && top < innerHeight * 0.9)) k = i;
      });
      setCurrent(k);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    // figures and code load after the first paint and move the sections: recompute when the layout changes
    const ro = new ResizeObserver(onScroll);
    ro.observe(document.body);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      ro.disconnect();
    };
  }, [key]);

  return current;
}
