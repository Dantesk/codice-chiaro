/*
 * Isometric (2:1) SVG library: every component is drawn from prisms, cylinders and face decals,
 * lit from the top-left (top face lightest, left face base color, right face darkest).
 * Coordinates: a along the iso X axis, b along the iso Y axis, h up. The origin is the center of the footprint.
 */

import type { ReactNode } from "react";

const C30 = 0.8660254;

/** Iso point → screen. */
export const P = (a: number, b: number, h = 0): [number, number] => [(a - b) * C30, (a + b) * 0.5 - h];
const pts = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** Mixes a hex color with white (k > 0) or black (k < 0). */
export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)));
  return `#${ch.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export interface Look {
  /** base color of the body */
  c: string;
  /** accent for lights and screens */
  glow: string;
}

/** A box: w along a, d along b, h tall, starting at height z. */
export function Prism({ w, d, h, z = 0, c, a0 = 0, b0 = 0, stroke = true }: { w: number; d: number; h: number; z?: number; c: string; a0?: number; b0?: number; stroke?: boolean }) {
  const A = (a: number, b: number, hh: number) => P(a0 + a, b0 + b, hh);
  const top = [A(-w / 2, -d / 2, z + h), A(w / 2, -d / 2, z + h), A(w / 2, d / 2, z + h), A(-w / 2, d / 2, z + h)];
  const right = [A(w / 2, -d / 2, z), A(w / 2, d / 2, z), A(w / 2, d / 2, z + h), A(w / 2, -d / 2, z + h)];
  const left = [A(-w / 2, d / 2, z), A(w / 2, d / 2, z), A(w / 2, d / 2, z + h), A(-w / 2, d / 2, z + h)];
  const s = stroke ? { stroke: "rgba(255,255,255,0.14)", strokeWidth: 0.8, strokeLinejoin: "round" as const } : {};
  return (
    <g>
      <polygon points={pts(left)} fill={c} {...s} />
      <polygon points={pts(right)} fill={shade(c, -0.32)} {...s} />
      <polygon points={pts(top)} fill={shade(c, 0.22)} {...s} />
    </g>
  );
}

/** Decal on the left (front) face plane b = b0: draw in (a, h) coordinates. */
function LeftFace({ b0, children }: { b0: number; children: ReactNode }) {
  // (a, h) → screen: x = 0.866(a - b0), y = 0.5(a + b0) - h
  return <g transform={`matrix(${C30} 0.5 0 -1 ${(-b0 * C30).toFixed(2)} ${(b0 * 0.5).toFixed(2)})`}>{children}</g>;
}

/** Decal on the top face plane at height z: draw in (a, b) coordinates. */
function TopFace({ z, children }: { z: number; children: ReactNode }) {
  return <g transform={`matrix(${C30} 0.5 ${-C30} 0.5 0 ${-z})`}>{children}</g>;
}

/** Vertical cylinder (database, user body). */
function Cylinder({ r, h, z = 0, c, bands = 0 }: { r: number; h: number; z?: number; c: string; bands?: number }) {
  const rx = r * 1.2247;
  const ry = r * 0.7071;
  const y0 = -z;
  const y1 = -z - h;
  const id = `cyl-${c.slice(1)}-${r}-${h}`;
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor={c} />
          <stop offset="0.55" stopColor={shade(c, -0.12)} />
          <stop offset="1" stopColor={shade(c, -0.42)} />
        </linearGradient>
      </defs>
      <path d={`M${-rx},${y1} L${-rx},${y0} A${rx},${ry} 0 0 0 ${rx},${y0} L${rx},${y1} Z`} fill={`url(#${id})`} stroke="rgba(255,255,255,0.14)" strokeWidth={0.8} />
      {Array.from({ length: bands }, (_, i) => {
        const yy = y0 - ((i + 1) * h) / (bands + 1);
        return <path key={i} d={`M${-rx},${yy} A${rx},${ry} 0 0 0 ${rx},${yy}`} fill="none" stroke={shade(c, 0.35)} strokeOpacity={0.55} strokeWidth={1.2} />;
      })}
      <ellipse cx={0} cy={y1} rx={rx} ry={ry} fill={shade(c, 0.22)} stroke="rgba(255,255,255,0.18)" strokeWidth={0.8} />
    </g>
  );
}

function Leds({ b0, a, h, n, color }: { b0: number; a: number; h: number; n: number; color: string }) {
  return (
    <LeftFace b0={b0}>
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} cx={a + i * 6} cy={h} r={1.6} fill={color} className="iso-led" style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
    </LeftFace>
  );
}

/* ---------- the components ---------- */

const icons: Record<string, (l: Look) => ReactNode> = {
  server: ({ c, glow }) => (
    <g>
      {[0, 19, 38].map((z) => (
        <g key={z}>
          <Prism w={62} d={44} h={16} z={z} c={c} />
          <Leds b0={22} a={14} h={z + 8} n={3} color={glow} />
          <LeftFace b0={22}>
            {[-24, -19, -14, -9].map((a) => (
              <line key={a} x1={a} y1={z + 4} x2={a} y2={z + 12} stroke="rgba(0,0,0,0.45)" strokeWidth={1.4} />
            ))}
          </LeftFace>
        </g>
      ))}
    </g>
  ),
  api: ({ c, glow }) => (
    <g>
      <Prism w={66} d={46} h={26} c={c} />
      <TopFace z={26}>
        <text x={0} y={4} textAnchor="middle" fontSize={15} fontFamily="ui-monospace, monospace" fontWeight={700} fill={glow}>
          {"{ }"}
        </text>
      </TopFace>
      <Leds b0={23} a={10} h={13} n={4} color={glow} />
    </g>
  ),
  database: ({ c }) => <Cylinder r={30} h={48} c={c} bands={2} />,
  cache: ({ c, glow }) => (
    <g>
      <Cylinder r={26} h={30} c={c} bands={1} />
      <TopFace z={30}>
        <text x={0} y={5} textAnchor="middle" fontSize={14} fill={glow}>
          ⚡
        </text>
      </TopFace>
    </g>
  ),
  queue: ({ c }) => (
    <g>
      {[-30, -10, 10, 30].map((a, i) => (
        <Prism key={a} w={17} d={17} h={17} a0={a} c={i % 2 ? c : shade(c, 0.1)} />
      ))}
    </g>
  ),
  app: ({ c, glow }) => (
    <g>
      <Prism w={72} d={48} h={5} c={shade(c, -0.1)} />
      {/* the screen stands on the back edge */}
      <polygon points={pts([P(-34, -22, 5), P(34, -22, 5), P(34, -22, 52), P(-34, -22, 52)])} fill={shade(c, -0.35)} stroke="rgba(255,255,255,0.18)" />
      <LeftFace b0={-21.5}>
        <rect x={-30} y={10} width={60} height={38} fill="#0b0e1a" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={-26} y={40 - i * 8} width={14 + ((i * 17) % 30)} height={3} fill={i % 2 ? glow : "#8b93b0"} opacity={0.85} />
        ))}
      </LeftFace>
    </g>
  ),
  browser: ({ c, glow }) => (
    <g>
      <polygon points={pts([P(-36, 0, 0), P(36, 0, 0), P(36, 0, 56), P(-36, 0, 56)])} fill={shade(c, -0.2)} stroke="rgba(255,255,255,0.2)" />
      <LeftFace b0={0.5}>
        <rect x={-36} y={46} width={72} height={10} fill={shade(c, 0.15)} />
        {[0, 1, 2].map((i) => (
          <circle key={i} cx={-31 + i * 5} cy={51} r={1.6} fill={["#ff5f57", "#febc2e", "#28c840"][i]} />
        ))}
        <rect x={-32} y={6} width={64} height={36} fill="#0b0e1a" />
        <rect x={-28} y={30} width={40} height={4} fill={glow} opacity={0.8} />
        <rect x={-28} y={22} width={52} height={3} fill="#8b93b0" opacity={0.7} />
        <rect x={-28} y={15} width={30} height={3} fill="#8b93b0" opacity={0.7} />
      </LeftFace>
    </g>
  ),
  phone: ({ c, glow }) => (
    <g>
      <Prism w={30} d={7} h={56} c={c} />
      <LeftFace b0={3.6}>
        <rect x={-12} y={6} width={24} height={44} rx={2} fill="#0b0e1a" />
        <rect x={-9} y={36} width={14} height={3} fill={glow} />
        <rect x={-9} y={28} width={18} height={2.4} fill="#8b93b0" />
      </LeftFace>
    </g>
  ),
  cloud: ({ c }) => (
    <g>
      <ellipse cx={0} cy={4} rx={44} ry={14} fill="rgba(0,0,0,0.25)" />
      {[
        [-20, -14, 18],
        [2, -24, 24],
        [24, -12, 17],
        [8, -6, 20],
        [-8, -4, 16],
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={shade(c, 0.15 - i * 0.04)} />
      ))}
    </g>
  ),
  gateway: ({ c, glow }) => (
    <g>
      <Prism w={70} d={44} h={14} c={c} />
      {[-24, 24].map((a) => {
        const [x1, y1] = P(a, -14, 14);
        return <line key={a} x1={x1} y1={y1} x2={x1} y2={y1 - 30} stroke="#cfd6e6" strokeWidth={2.4} strokeLinecap="round" />;
      })}
      <Leds b0={22} a={-20} h={7} n={6} color={glow} />
    </g>
  ),
  firewall: ({ c }) => (
    <g>
      <Prism w={78} d={16} h={42} c={c} />
      <LeftFace b0={8}>
        {[10, 20, 30].map((h) => (
          <line key={h} x1={-39} y1={h} x2={39} y2={h} stroke="rgba(0,0,0,0.4)" strokeWidth={1.4} />
        ))}
        {[0, 1, 2, 3].map((row) =>
          [-26, -6, 14, 34].map((a) => <line key={`${row}${a}`} x1={a + (row % 2) * 10} y1={row * 10} x2={a + (row % 2) * 10} y2={row * 10 + 10} stroke="rgba(0,0,0,0.4)" strokeWidth={1.4} />),
        )}
      </LeftFace>
    </g>
  ),
  user: ({ c }) => (
    <g>
      <Cylinder r={13} h={26} c={c} />
      <circle cx={0} cy={-42} r={11} fill={shade(c, 0.2)} stroke="rgba(255,255,255,0.2)" />
    </g>
  ),
  attacker: ({ c }) => (
    <g>
      <Cylinder r={13} h={26} c={c} />
      <path d="M-14,-34 Q0,-66 14,-34 L10,-30 Q0,-40 -10,-30 Z" fill={shade(c, -0.25)} />
      <circle cx={0} cy={-40} r={8} fill="#0a0a0f" />
      <circle cx={-3} cy={-41} r={1.4} fill="#ff5c7a" />
      <circle cx={3} cy={-41} r={1.4} fill="#ff5c7a" />
    </g>
  ),
  agent: ({ c, glow }) => (
    <g>
      <Prism w={48} d={48} h={22} c={c} />
      <TopFace z={22}>
        <circle cx={0} cy={0} r={15} fill="none" stroke={glow} strokeWidth={2} opacity={0.8} />
        <circle cx={0} cy={0} r={7} fill={glow} className="iso-pulse" />
      </TopFace>
      <ellipse cx={0} cy={-38} rx={30} ry={9} fill="none" stroke={glow} strokeOpacity={0.5} strokeDasharray="3 4" className="iso-orbit" />
    </g>
  ),
  terminal: ({ c, glow }) => (
    <g>
      <Prism w={66} d={48} h={10} c={c} />
      <TopFace z={10}>
        <rect x={-29} y={-20} width={58} height={40} rx={3} fill="#0b0e1a" />
        <text x={-22} y={-2} fontSize={12} fontFamily="ui-monospace, monospace" fill={glow} fontWeight={700}>
          {">_"}
        </text>
        <rect x={-22} y={6} width={30} height={2.5} fill="#8b93b0" />
      </TopFace>
    </g>
  ),
  file: ({ c, glow }) => (
    <g>
      <polygon points={pts([P(-20, 0, 0), P(20, 0, 0), P(20, 0, 46), P(-10, 0, 56), P(-20, 0, 56)])} fill="#e8ecf5" stroke="rgba(0,0,0,0.25)" />
      <polygon points={pts([P(10, 0, 56), P(20, 0, 46), P(10, 0, 46)])} fill="#c3cad8" />
      <LeftFace b0={0.5}>
        <rect x={-16} y={42} width={20} height={4} fill={c} />
        {[34, 27, 20, 13].map((h, i) => (
          <rect key={h} x={-16} y={h} width={30 - (i % 2) * 8} height={2.6} fill={i === 1 ? glow : "#8b93b0"} />
        ))}
      </LeftFace>
    </g>
  ),
  package: ({ c }) => (
    <g>
      <Prism w={48} d={48} h={40} c="#b08455" />
      <Prism w={10} d={48.5} h={40.5} c={c} />
    </g>
  ),
  repo: ({ c, glow }) => (
    <g>
      <Prism w={58} d={42} h={10} c={shade(c, -0.15)} />
      <Prism w={58} d={42} h={10} z={12} c={c} />
      <TopFace z={22}>
        <circle cx={-10} cy={-8} r={4} fill={glow} />
        <circle cx={-10} cy={10} r={4} fill={glow} />
        <circle cx={10} cy={2} r={4} fill={glow} />
        <path d="M-10,-4 L-10,6 M-10,-2 Q-10,2 6,2" stroke={glow} strokeWidth={2} fill="none" />
      </TopFace>
    </g>
  ),
  lock: ({ c }) => (
    <g>
      <path d="M-13,-30 L-13,-46 A13,13 0 0 1 13,-46 L13,-30" fill="none" stroke="#cfd6e6" strokeWidth={5} strokeLinecap="round" />
      <Prism w={36} d={20} h={32} c={c} />
      <LeftFace b0={10}>
        <circle cx={0} cy={18} r={4} fill="#0a0a0f" />
        <rect x={-1.6} y={8} width={3.2} height={8} fill="#0a0a0f" />
      </LeftFace>
    </g>
  ),
  key: ({ c }) => (
    <TopFace z={4}>
      <circle cx={-18} cy={0} r={11} fill="none" stroke={c} strokeWidth={6} />
      <rect x={-8} y={-3} width={36} height={6} fill={c} />
      <rect x={18} y={3} width={5} height={8} fill={c} />
      <rect x={26} y={3} width={5} height={6} fill={c} />
    </TopFace>
  ),
  shield: ({ c }) => (
    <g>
      <ellipse cx={0} cy={4} rx={26} ry={10} fill="rgba(0,0,0,0.25)" />
      <path d="M0,-64 L26,-54 Q26,-14 0,0 Q-26,-14 -26,-54 Z" fill={c} stroke="rgba(255,255,255,0.3)" />
      <path d="M0,-64 L26,-54 Q26,-14 0,0 Z" fill={shade(c, -0.25)} />
      <path d="M-10,-32 L-3,-24 L12,-42" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  secret: ({ c, glow }) => (
    <g>
      <Prism w={46} d={40} h={40} c={c} />
      <LeftFace b0={20}>
        <circle cx={0} cy={20} r={10} fill="none" stroke={glow} strokeWidth={2.4} />
        <circle cx={0} cy={20} r={2.4} fill={glow} />
      </LeftFace>
    </g>
  ),
  vm: ({ c, glow }) => (
    <g>
      <Prism w={40} d={30} h={24} c={c} />
      {/* the isolation boundary */}
      <g opacity={0.9}>
        <polygon points={pts([P(-40, -32, 52), P(40, -32, 52), P(40, 32, 52), P(-40, 32, 52)])} fill={glow} fillOpacity={0.06} stroke={glow} strokeOpacity={0.7} strokeDasharray="5 4" />
        {[
          [-40, 32],
          [40, 32],
          [40, -32],
        ].map(([a, b], i) => {
          const [x1, y1] = P(a, b, 0);
          const [, y2] = P(a, b, 52);
          return <line key={i} x1={x1} y1={y1} x2={x1} y2={y2} stroke={glow} strokeOpacity={0.55} strokeDasharray="5 4" />;
        })}
        <polygon points={pts([P(-40, 32, 0), P(40, 32, 0), P(40, -32, 0)])} fill="none" stroke={glow} strokeOpacity={0.55} strokeDasharray="5 4" />
      </g>
    </g>
  ),
  container: ({ c }) => (
    <g>
      <Prism w={70} d={34} h={30} c={c} />
      <LeftFace b0={17}>
        {[-28, -20, -12, -4, 4, 12, 20, 28].map((a) => (
          <line key={a} x1={a} y1={3} x2={a} y2={27} stroke="rgba(0,0,0,0.35)" strokeWidth={2} />
        ))}
      </LeftFace>
    </g>
  ),
  ci: ({ c, glow }) => (
    <g>
      <Prism w={62} d={44} h={12} c={c} />
      <TopFace z={12}>
        <g className="iso-spin">
          <circle cx={0} cy={0} r={12} fill="none" stroke={glow} strokeWidth={5} strokeDasharray="5 3.4" />
          <circle cx={0} cy={0} r={5} fill={glow} />
        </g>
      </TopFace>
    </g>
  ),
};

/** Height of the drawing above the base (to place badges). */
export const ICON_TOP: Record<string, number> = { server: 62, api: 40, database: 64, cache: 44, queue: 26, app: 60, browser: 62, phone: 62, cloud: 54, gateway: 50, firewall: 56, user: 60, attacker: 66, agent: 54, terminal: 26, file: 62, package: 56, repo: 34, lock: 64, key: 20, shield: 70, secret: 56, vm: 66, container: 46, ci: 32 };

export function IsoIcon({ kind, look }: { kind: string; look: Look }) {
  const draw = icons[kind] ?? icons.server;
  return <g>{draw(look)}</g>;
}
