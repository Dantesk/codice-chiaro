"use client";

import { useEffect, useRef, useState } from "react";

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

/** Code panel driven by the stage: opens the file of the current section and lights up its lines. */
export function GuidedCode({ files, active, labels }: { files: CodeFile[]; active: CodeRef | null; labels: { copy: string; copied: string; lines: string } }) {
  // a file picked by hand wins until the reading moves to another code section
  const [manual, setManual] = useState<{ file: string; for: CodeRef | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const file = manual && manual.for === active ? manual.file : (active?.file ?? files[0]?.filename);
  const current = files.find((f) => f.filename === file) ?? files[0];
  const range = active && active.file === current?.filename ? [active.from, active.to] : null;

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
  }, [range?.[0], range?.[1], current]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!current) return null;
  return (
    <div className="guided">
      <div className="guided-tabs" role="tablist">
        {files.map((f) => (
          <button key={f.filename} role="tab" aria-selected={f.filename === current.filename} className={f.filename === current.filename ? "on" : ""} onClick={() => setManual({ file: f.filename, for: active })}>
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
