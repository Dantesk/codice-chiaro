"use client";

import { useState } from "react";

export interface HighlightedFile {
  filename: string;
  language: string;
  lines: number;
  html: string;
  raw: string;
  /** What this file is (from the example description). */
  title?: string;
  description?: string;
}

/** The example project as a device: every file is a component you can open. */
export function CodeViewer({ files, labels, repoFolderUrl }: { files: HighlightedFile[]; labels: { copy: string; copied: string; github: string; files: string }; repoFolderUrl: string | null }) {
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const f = files[active];
  return (
    <div className="code-viewer">
      <div className="code-files" role="tablist">
        {files.map((x, i) => (
          <button key={x.filename} role="tab" aria-selected={i === active} className={i === active ? "active" : ""} onClick={() => setActive(i)}>
            <span className="pin" />
            <span className="name">{x.filename}</span>
            <span className="meta">{x.lines}</span>
          </button>
        ))}
        <div className="code-files-foot">
          {files.length} {labels.files}
          {repoFolderUrl && (
            <a href={repoFolderUrl} target="_blank" rel="noreferrer">
              {labels.github} ↗
            </a>
          )}
        </div>
      </div>
      <div className="code-pane">
        <div className="code-bar">
          <span className="dots">
            <i />
            <i />
            <i />
          </span>
          <span className="file">{f.filename}</span>
          <button
            onClick={() => {
              navigator.clipboard.writeText(f.raw);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? labels.copied : labels.copy}
          </button>
        </div>
        {(f.title || f.description) && (
          <p className="code-desc">
            {f.title && <b>{f.title}</b>}
            {f.title && f.description && " — "}
            {f.description}
          </p>
        )}
        <div className="code-body" dangerouslySetInnerHTML={{ __html: f.html }} />
      </div>
    </div>
  );
}
