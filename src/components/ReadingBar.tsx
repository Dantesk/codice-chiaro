"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useReadingSection } from "@/lib/reading";

/**
 * Appears under the header once the reader is into the article: reading progress, the current section
 * and a table of contents to jump anywhere.
 */
export function ReadingBar({ sections, labels }: { sections: { id: string; title: string }[]; labels: { toc: string; top: string } }) {
  const [show, setShow] = useState(false);
  const current = useReadingSection(useMemo(() => sections.map((s) => s.id), [sections]));
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const article = document.querySelector<HTMLElement>(".article-body");
    const onScroll = () => {
      if (!article) return;
      const r = article.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      setShow(r.top < 80 && r.bottom > 120);
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="readbar" data-show={show} aria-hidden={!show}>
      <div className="readbar-inner">
        <button className="readbar-toc" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="readbar-n">
            {current + 1}/{sections.length}
          </span>
          <span className="readbar-title">{sections[current]?.title}</span>
          <span className="readbar-caret">{open ? "▴" : "▾"}</span>
        </button>
        <a href="#content" className="readbar-top" onClick={() => setOpen(false)}>
          ↑ {labels.top}
        </a>
      </div>
      <div className="readbar-progress">
        <div ref={bar} />
      </div>
      {open && (
        <nav className="readbar-menu" aria-label={labels.toc}>
          <p>{labels.toc}</p>
          <ol>
            {sections.map((s, i) => (
              <li key={s.id} className={i === current ? "on" : ""}>
                <a href={`#${s.id}`} onClick={() => setOpen(false)}>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
    </div>
  );
}
