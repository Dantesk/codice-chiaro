import { Fragment } from "react";

/** Post text: paragraphs, "•" bullet lists and **bold**. */
export function Bold({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}

export function RichText({ text }: { text: string }) {
  const blocks = text.trim().split(/\n\s*\n/);
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split("\n").filter((l) => l.trim());
        if (lines.length && lines.every((l) => /^\s*[•\-–]\s/.test(l))) {
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}>
                  <Bold text={l.replace(/^\s*[•\-–]\s/, "")} />
                </li>
              ))}
            </ul>
          );
        }
        // mixed block: first lines as paragraph, bullets as list
        const firstBullet = lines.findIndex((l) => /^\s*[•\-–]\s/.test(l));
        if (firstBullet > 0) {
          return (
            <Fragment key={i}>
              <p>
                <Bold text={lines.slice(0, firstBullet).join(" ")} />
              </p>
              <ul>
                {lines.slice(firstBullet).map((l, j) => (
                  <li key={j}>
                    <Bold text={l.replace(/^\s*[•\-–]\s/, "")} />
                  </li>
                ))}
              </ul>
            </Fragment>
          );
        }
        return (
          <p key={i}>
            <Bold text={lines.join(" ")} />
          </p>
        );
      })}
    </>
  );
}
