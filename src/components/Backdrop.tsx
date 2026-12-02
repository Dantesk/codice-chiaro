/*
 * The background of the Codice Chiaro cards ("terminal" style), animated and very transparent:
 * lines of code scrolling up like terminal output (some of them being typed), scanlines with a passing beam,
 * and the violet/cyan glows. Deterministic (no hydration mismatch); static with reduced motion.
 */

function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Bar = { w: number; c: "a" | "p" | "w"; o: number; typing: boolean; delay: number };

function rows(seed: number, n: number): Bar[][] {
  const r = prng(seed);
  return Array.from({ length: n }, () => {
    const parts = 1 + Math.floor(r() * 4);
    return Array.from({ length: parts }, () => ({
      w: Math.round(40 + r() * 170),
      c: r() < 0.25 ? "a" : r() < 0.5 ? "p" : "w",
      o: Math.round((0.35 + r() * 0.65) * 100) / 100,
      typing: r() < 0.12,
      delay: Math.round(r() * 9000),
    }));
  });
}

function Column({ seed, side }: { seed: number; side: "left" | "right" }) {
  const data = rows(seed, 48);
  const block = (k: number) => (
    <div className="bd-block" key={k} aria-hidden>
      {data.map((bars, i) => (
        <div className="bd-row" key={i} style={{ paddingLeft: (i % 3) * 40 }}>
          {bars.map((b, j) => (
            <span
              key={j}
              className={`bd-bar ${b.c}${b.typing ? " typing" : ""}`}
              style={{ width: b.w, opacity: b.o, animationDelay: b.typing ? `${b.delay}ms` : undefined }}
            />
          ))}
        </div>
      ))}
    </div>
  );
  // two identical blocks: the track scrolls by one block and loops seamlessly
  return (
    <div className={`bd-col ${side}`}>
      <div className="bd-track">
        {block(0)}
        {block(1)}
      </div>
    </div>
  );
}

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden>
      <div className="bd-glow" />
      <Column seed={11} side="left" />
      <Column seed={29} side="right" />
      <div className="bd-scan" />
      {/* the card window: top border and the three buttons in its corner */}
      <div className="bd-frame">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
