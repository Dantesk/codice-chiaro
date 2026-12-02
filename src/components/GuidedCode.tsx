"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export interface CodeFile {
  filename: string;
  html: string;
  raw: string;
  lines: number;
}

export interface CodeRef {
  section: number;
  file: string;
  from: number;
  to: number;
  note: string;
}

/**
 * Sticky code panel that follows the reading: when a section scrolls into view,
 * its file opens and the lines it explains light up.
 */
export function GuidedCode({ files, refs, labels }: { files: CodeFile[]; refs: CodeRef[]; labels: { copy: string; copied: string; lines: string } }) {
  const [active, setActive] = useState<CodeRef | null>(refs[0] ?? null);
  const [file, setFile] = useState(refs[0]?.file ?? files[0]?.filename);
  const [copied, setCopied] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const current = files.find((f) => f.filename === file) ?? files[0];

  // follow the article: the section in the middle of the viewport drives the panel
  useEffect(() => {
    const els = refs.map((r) => document.getElementById(`s-${r.section}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!seen) return;
        const ref = refs.find((r) => `s-${r.section}` === seen.target.id);
        if (ref) {
          setActive(ref);
          setFile(ref.file);
        }
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [refs]);

  // highlight the lines and bring them into view inside the panel
  const range = useMemo(() => (active && active.file === current?.filename ? [active.from, active.to] : null), [active, current]);
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const lines = el.querySelectorAll<HTMLElement>(".line");
    lines.forEach((l, i) => l.classList.toggle("hl", Boolean(range && i + 1 >= range[0] && i + 1 <= range[1])));
    if (range) {
      const first = lines[range[0] - 1];
      if (first) el.scrollTo({ top: first.offsetTop - 60, behavior: "smooth" });
    }
    el.dataset.dim = range ? "1" : "";
  }, [range, current]);

  if (!current) return null;
  return (
    <div className="guided">
      <div className="guided-tabs" role="tablist">
        {files.map((f) => (
          <button key={f.filename} role="tab" aria-selected={f.filename === current.filename} className={f.filename === current.filename ? "on" : ""} onClick={() => setFile(f.filename)}>
            {f.filename.split("/").pop()}
          </button>
        ))}
      </div>
      <div className="guided-bar">
        <span className="path">{current.filename}</span>
        {range && (
          <span className="range">
            {labels.lines} {range[0]}–{range[1]}
          </span>
        )}
        <button
          onClick={() => {
            navigator.clipboard.writeText(current.raw);
            setCopied(true);
            setTimeout(() => setCopied(false), 1400);
          }}
        >
          {copied ? labels.copied : labels.copy}
        </button>
      </div>
      {active && range && <p className="guided-note">{active.note}</p>}
      <div ref={body} className="guided-body" dangerouslySetInnerHTML={{ __html: current.html }} />
    </div>
  );
}
