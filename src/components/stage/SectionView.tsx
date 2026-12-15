import type { SectionView as View } from "@/lib/content";

/*
 * The view that fits a section's content, in plain semantic HTML (lists, table, definition list): readable by
 * screen readers and in reader mode, no drawing. Used next to the text (it follows the reading) and inline on
 * small screens. `focus` highlights the element the section is about.
 */

export interface ViewLabels {
  yes: string;
  no: string;
  otherwise: string;
}

/** Cells that are a verdict get a color (always with their text, never color alone). */
const mark = (cell: string) => (/^(✓|ok|pass|sì|si|yes)$/i.test(cell) ? "yes" : /^(✗|fail|no|ko)$/i.test(cell) ? "no" : /^(warn|warning|!|⚠)$/i.test(cell) ? "warn" : undefined);

function Body({ v, labels }: { v: View; labels: ViewLabels }) {
  switch (v.kind) {
    case "ladder":
      return (
        <ol className="vw-ladder" style={{ ["--steps" as string]: v.steps.length }}>
          {v.steps.map((s, i) => (
            <li key={i} aria-current={v.focus === i || undefined} style={{ ["--i" as string]: i }}>
              <p className="vw-step">
                <span>{s.label}</span> {s.title}
              </p>
              <dl>
                {s.facts.map((f, j) => (
                  <div key={j}>
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
      );
    case "matrix":
      return (
        <div className="vw-scroll" tabIndex={0} role="region" aria-label={v.title}>
          <table className="vw-matrix">
            <thead>
              <tr>
                <td />
                {v.columns.map((c, i) => (
                  <th key={i} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {v.rows.map((r, i) => (
                <tr key={i} aria-current={v.focus === i || undefined}>
                  <th scope="row">{r.label}</th>
                  {r.cells.map((c, j) => (
                    <td key={j} data-mark={mark(c)}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "decision":
      return (
        <ol className="vw-decision">
          {v.questions.map((q, i) => (
            <li key={i} aria-current={v.focus === i || undefined}>
              <p className="vw-q">{q.question}</p>
              <p className="vw-yes">
                <b>{labels.yes} →</b> {q.yes}
              </p>
              <p className="vw-no" aria-hidden>
                {labels.no} ↓
              </p>
            </li>
          ))}
          <li className="vw-otherwise">
            <b>{labels.otherwise} →</b> {v.otherwise}
          </li>
        </ol>
      );
    case "timeline":
      return (
        <ol className="vw-timeline">
          {v.events.map((e, i) => (
            <li key={i} aria-current={v.focus === i || undefined}>
              <b>{e.date}</b>
              <span>{e.label}</span>
              {e.detail && <small>{e.detail}</small>}
            </li>
          ))}
        </ol>
      );
    case "checklist":
      return (
        <ul className="vw-checklist">
          {v.items.map((it, i) => (
            <li key={i}>
              <span>{it.label}</span>
              {it.detail && <small>{it.detail}</small>}
            </li>
          ))}
        </ul>
      );
    case "numbers":
      return (
        <dl className="vw-numbers">
          {v.items.map((it, i) => (
            <div key={i}>
              <dt>{it.label}</dt>
              <dd>{it.value}</dd>
              {it.detail && <dd className="vw-detail">{it.detail}</dd>}
            </div>
          ))}
        </dl>
      );
    case "compare":
      return (
        <div className="vw-compare">
          {[v.before, v.after].map((side, i) => (
            <figure key={i} data-side={i === 0 ? "before" : "after"}>
              <figcaption>{side.label}</figcaption>
              <ul>
                {side.lines.map((l, j) => (
                  <li key={j}>{l}</li>
                ))}
              </ul>
            </figure>
          ))}
        </div>
      );
  }
}

export function SectionView({ view, labels, headingLevel = "p" }: { view: View; labels: ViewLabels; headingLevel?: "p" | "h3" }) {
  const Title = headingLevel;
  return (
    <div className="vw" data-kind={view.kind}>
      <Title className="stage-title">{view.title}</Title>
      <div className="vw-body">
        <Body v={view} labels={labels} />
      </div>
      {view.caption && <p className="vw-caption">{view.caption}</p>}
    </div>
  );
}
