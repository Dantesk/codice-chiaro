"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { DURATION, nav, STATIONS } from "@/lib/nav";

/*
 * The inside of the computer, built like the real hardware (stylized, not invented):
 * LCD panel → monitor board and HDMI receptacle → inside the HDMI cable → motherboard traces → DDR5 module
 * → inside a DRAM chip → CPU package → die → caches → pipeline → AES unit.
 * The camera travels along -Z; each station only renders while the camera is in its stretch.
 */

export const CYAN = new THREE.Color("#22d3ee");
export const VIOLET = new THREE.Color("#8b7bff");
export const hot = (c: THREE.Color | string, k: number) => new THREE.Color(c).multiplyScalar(k);
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const local = (u: number, a: number, b: number) => clamp01((u - a) / (b - a));

/* Z of the stations along the path. */
export const Z = {
  start: 8,
  glass: 0,
  lc: -0.7,
  tft: -1.4,
  backlight: -2.1,
  receptacle: -6.6,
  cableIn: -7,
  cableOut: -34,
  gpuPort: -34.6,
  dimm: -46,
  array: -50.2,
  ihs: -53,
  die: -55.6,
  l3: -56.2,
  l2: -58.4,
  l1: -60.4,
  pipeline: -64.6,
  aes: -70.4,
};

/*
 * The shot list. Each key is [journey progress, camera position, look-at point, fov, roll]:
 * a cinematic path with oblique angles, crane moves, orbits and tracking shots instead of a straight tunnel.
 */
type Shot = [number, [number, number, number], [number, number, number], number, number];
const SHOTS: Shot[] = [
  [0.0, [0, 0, 8], [0, 0, 0], 55, 0], // in front of the page
  [0.07, [0, 0, 1.3], [0, 0, 0], 26, 0], // dolly zoom: closer while the lens narrows, the pixels swell
  [0.12, [0, 0.1, -0.9], [0, -0.4, -4], 62, 0], // through the LCD layers
  [0.17, [2.2, 1.6, -3.4], [0, -0.7, -6.6], 52, 0.05], // crane over the monitor board, 3/4 on the HDMI port
  [0.21, [0, 0.05, -5.3], [0, 0, -9], 58, 0], // lined up, entering the receptacle
  [0.26, [0.2, 0.1, -12.5], [0.6, 0.3, -19], 62, 0.45], // inside the cable, banking
  [0.31, [-0.3, -0.1, -24], [-0.5, 0, -31], 62, -0.4],
  [0.35, [0, 0, -33.2], [0, 0, -37], 58, 0], // out of the GPU connector
  [0.41, [3.6, 3.4, -37.5], [0, -0.4, -44.5], 50, 0.06], // crane up: the motherboard and the DDR5 module
  [0.46, [0.7, 0.9, -42.8], [0, 0.35, -46], 48, 0], // gliding down on the DRAM chip
  [0.5, [0, 0.3, -46.7], [0, 0.1, -50.2], 55, 0], // into the chip
  [0.54, [-2.8, 1.3, -47.4], [0, 0, -50.2], 50, -0.04], // the cell array, seen at an angle
  [0.59, [-1.6, 0.7, -47.9], [0.5, -0.3, -50.2], 48, 0],
  [0.64, [4.4, 3.2, -49.8], [0, 0, -53], 52, 0.05], // orbit around the CPU while the lid lifts
  [0.68, [1.6, 4.2, -52.2], [0, 0, -55.6], 50, 0], // the die from above
  [0.72, [0, 0.6, -54.2], [0, 0, -56.8], 58, 0], // diving into the die
  [0.76, [0, 0, -58.8], [0, -0.1, -62.5], 60, 0], // cache corridor L3 → L2 → L1
  [0.8, [-3.4, 0.5, -62.2], [-0.6, -0.6, -64.6], 50, 0], // tracking shot along the pipeline
  [0.84, [2.6, 0.4, -62.5], [1.2, -0.6, -64.6], 50, 0],
  [0.88, [4.2, 2.4, -64.9], [0, 0, -70.4], 50, 0.04], // AES unit at 3/4
  [0.93, [-3.6, 1.5, -64.8], [0, 0, -70.4], 50, -0.04], // orbit during the rounds
];
const RETURN: Shot = [1, [0, 0, 8], [0, 0, 0], 55, 0];

const posCurve = new THREE.CatmullRomCurve3(SHOTS.map((k) => new THREE.Vector3(...k[1])), false, "centripetal");
const lookCurve = new THREE.CatmullRomCurve3(SHOTS.map((k) => new THREE.Vector3(...k[2])), false, "centripetal");

export interface Pose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
  roll: number;
}

/** Camera pose for the journey progress u. The short version just dives into the screen and comes back. */
export function cameraPose(u: number, mode: "full" | "short", out: Pose): Pose {
  if (mode === "short") {
    const z = u < 0.5 ? THREE.MathUtils.lerp(Z.start, -14, ease(u / 0.5)) : THREE.MathUtils.lerp(-14, Z.start, ease((u - 0.5) / 0.5));
    out.pos.set(0, 0, z);
    out.look.set(0, 0, z - 10);
    out.fov = 55;
    out.roll = 0;
    return out;
  }
  const last = SHOTS[SHOTS.length - 1];
  if (u >= last[0]) {
    // the way back: pulled out of the machine, accelerating, back to the screen
    const t = Math.pow((u - last[0]) / (RETURN[0] - last[0]), 2);
    out.pos.set(...last[1]).lerp(new THREE.Vector3(...RETURN[1]), t);
    out.look.set(...last[2]).lerp(new THREE.Vector3(...RETURN[2]), Math.min(1, t * 1.4));
    out.fov = THREE.MathUtils.lerp(last[3], RETURN[3], t);
    out.roll = THREE.MathUtils.lerp(last[4], 0, t);
    return out;
  }
  let i = 0;
  while (i < SHOTS.length - 2 && u > SHOTS[i + 1][0]) i++;
  const [u0, , , f0, r0] = SHOTS[i];
  const [u1, , , f1, r1] = SHOTS[i + 1];
  const s = clamp01((u - u0) / (u1 - u0));
  const t = (i + s) / (SHOTS.length - 1);
  posCurve.getPoint(t, out.pos);
  lookCurve.getPoint(t, out.look);
  const e = s * s * (3 - 2 * s);
  out.fov = THREE.MathUtils.lerp(f0, f1, e);
  out.roll = THREE.MathUtils.lerp(r0, r1, e);
  return out;
}

/** Journey progress for the current phase. */
export function progress() {
  const s = nav.get();
  const el = performance.now() - s.since;
  if (s.phase === "journey") return { s, u: clamp01(el / DURATION.journey[s.mode]), el };
  return { s, u: s.phase === "assemble" ? 1 : 0, el };
}

const stationT = (u: number, id: (typeof STATIONS)[number]["id"]) => {
  const st = STATIONS.find((x) => x.id === id)!;
  return local(u, st.from, st.to);
};

/** Shows a group only while the camera is in its stretch. */
function useZRange(zmin: number, zmax: number, hide?: () => boolean) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.visible = camera.position.z > zmin && camera.position.z < zmax && !hide?.();
  });
  return ref;
}

/* ---------- procedural textures ---------- */

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, opts: { repeat?: [number, number]; nearest?: boolean; srgb?: boolean } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...opts.repeat);
  }
  if (opts.nearest) t.magFilter = THREE.NearestFilter;
  t.anisotropy = 8;
  return t;
}

function prng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Text drawn on a transparent texture (silkscreen, laser marking, labels). */
export function textTex(lines: string[], o: { color?: string; size?: number; w?: number; h?: number; weight?: number; align?: CanvasTextAlign; bg?: string } = {}) {
  const w = o.w ?? 512;
  const h = o.h ?? 128;
  return tex(w, h, (g) => {
    if (o.bg) {
      g.fillStyle = o.bg;
      g.fillRect(0, 0, w, h);
    }
    g.fillStyle = o.color ?? "#ffffff";
    g.font = `${o.weight ?? 600} ${o.size ?? 34}px ui-monospace, Menlo, monospace`;
    g.textAlign = o.align ?? "center";
    g.textBaseline = "middle";
    const x = g.textAlign === "left" ? 16 : w / 2;
    lines.forEach((l, i) => g.fillText(l, x, h / 2 + (i - (lines.length - 1) / 2) * (o.size ?? 34) * 1.25));
  });
}

/** Solder mask with copper traces: length-matched serpentines, vias and silkscreen. */
function pcbTexture(seed: number, w = 1024, h = 2048, labels: string[] = []) {
  return tex(w, h, (g) => {
    const r = prng(seed);
    g.fillStyle = "#0b1712";
    g.fillRect(0, 0, w, h);
    // copper under green-black solder mask looks olive/gold
    g.strokeStyle = "#6f7d3a";
    g.lineCap = "round";
    for (let p = 0; p < 9; p++) {
      const x0 = 70 + p * 105;
      for (const off of [0, 14]) {
        g.lineWidth = 6;
        g.beginPath();
        let y = h;
        let x = x0 + off;
        g.moveTo(x, y);
        // straight run, then a serpentine that equalizes the length of the pair against the others
        const serp = 380 + r() * 900;
        g.lineTo(x, serp + 160);
        for (let k = 0; k < 4; k++) {
          g.lineTo(x + 34, serp + 160 - k * 40 - 10);
          g.lineTo(x + 34, serp + 160 - k * 40 - 30);
          g.lineTo(x, serp + 160 - k * 40 - 40);
        }
        g.lineTo(x, 0);
        g.stroke();
      }
    }
    // vias
    for (let i = 0; i < 160; i++) {
      const x = r() * w;
      const y = r() * h;
      g.fillStyle = "#c9a54a";
      g.beginPath();
      g.arc(x, y, 7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#0b1712";
      g.beginPath();
      g.arc(x, y, 3, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(235,240,230,0.75)";
    g.font = "600 30px ui-monospace, Menlo, monospace";
    labels.forEach((l, i) => g.fillText(l, 40 + (i % 2) * 520, 120 + i * 420));
  });
}

/* ---------- 1. LCD panel, monitor board, HDMI receptacle ---------- */

function Monitor() {
  const vis = useZRange(Z.receptacle - 0.3, 40);
  const subpixels = useMemo(
    () =>
      tex(
        48,
        48,
        (g) => {
          g.fillStyle = "#050505"; // black matrix between subpixels
          g.fillRect(0, 0, 48, 48);
          const cols = [
            ["#ff4d4d", "#a10f1f"],
            ["#5dff8f", "#0e8f3d"],
            ["#4d8dff", "#0f3ea1"],
          ];
          cols.forEach(([a, b], i) => {
            const grd = g.createLinearGradient(0, 4, 0, 44);
            grd.addColorStop(0, a);
            grd.addColorStop(1, b);
            g.fillStyle = grd;
            g.beginPath();
            g.roundRect(3 + i * 15, 4, 12, 40, 3);
            g.fill();
          });
        },
        { repeat: [150, 84] },
      ),
    [],
  );
  const tft = useMemo(
    () =>
      tex(
        64,
        64,
        (g) => {
          g.clearRect(0, 0, 64, 64);
          g.fillStyle = "#c3cad8";
          g.fillRect(0, 0, 64, 3); // gate line
          g.fillRect(0, 0, 3, 64); // data line
          g.fillStyle = "#8f98ad";
          g.fillRect(5, 5, 12, 12); // thin-film transistor
          g.strokeStyle = "rgba(200,210,230,0.35)";
          g.strokeRect(20, 6, 40, 54); // transparent pixel electrode (ITO)
        },
        { repeat: [70, 40] },
      ),
    [],
  );
  const board = useMemo(() => pcbTexture(5, 1024, 1024, ["U1 SCALER", "J1 HDMI", "TMDS_RX", "C14 10uF"]), []);
  const scalerTxt = useMemo(() => textTex(["SCALER", "CC-2026"], { color: "#c9ced8", size: 40, bg: "#141518" }), []);
  // liquid-crystal molecules: rods that twist to let the light through
  const rods = useRef<THREE.InstancedMesh>(null);
  const d = useMemo(() => new THREE.Object3D(), []);
  const RX = 34;
  const RY = 19;
  useFrame(({ clock }) => {
    const m = rods.current;
    if (!m || !vis.current?.visible) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < RX * RY; i++) {
      const x = (i % RX) - RX / 2;
      const y = Math.floor(i / RX) - RY / 2;
      d.position.set(x * 0.42 + 0.2, y * 0.42 + 0.2, Z.lc);
      d.rotation.set(Math.PI / 2, 0, Math.sin(t * 2 + x * 0.3 + y * 0.2) * 1.2);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  const leds = useMemo(() => Array.from({ length: 36 }, (_, i) => -7 + i * 0.4), []);
  return (
    <group ref={vis}>
      {/* RGB subpixels (they light the scene a little) */}
      <mesh position={[0, 0, Z.glass]}>
        <planeGeometry args={[16, 9]} />
        <meshBasicMaterial map={subpixels} color={hot("#ffffff", 1.25)} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {/* front glass: catches reflections */}
      <mesh position={[0, 0, Z.glass + 0.06]}>
        <planeGeometry args={[16, 9]} />
        <meshStandardMaterial color="#9fb4ff" transparent opacity={0.06} roughness={0.05} metalness={0.4} />
      </mesh>
      <instancedMesh ref={rods} args={[undefined, undefined, RX * RY]}>
        <cylinderGeometry args={[0.035, 0.035, 0.32, 6]} />
        <meshStandardMaterial color="#cfe3ff" transparent opacity={0.65} roughness={0.2} metalness={0.1} emissive="#3a5bd0" emissiveIntensity={0.3} />
      </instancedMesh>
      <mesh position={[0, 0, Z.tft]}>
        <planeGeometry args={[16, 9]} />
        <meshStandardMaterial map={tft} transparent metalness={0.85} roughness={0.3} side={THREE.DoubleSide} />
      </mesh>
      {/* backlight: diffuser sheet lit by an LED strip on the bottom edge */}
      <mesh position={[0, 0, Z.backlight]}>
        <planeGeometry args={[16, 9]} />
        <meshBasicMaterial color={hot("#cfe0ff", 0.9)} transparent opacity={0.22} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {leds.map((x) => (
        <mesh key={x} position={[x, -4.35, Z.backlight - 0.1]}>
          <boxGeometry args={[0.18, 0.08, 0.12]} />
          <meshBasicMaterial color={hot("#ffffff", 6)} toneMapped={false} />
        </mesh>
      ))}
      {/* monitor main board with the scaler and the HDMI receptacle */}
      <mesh position={[0, -1.6, (Z.backlight + Z.receptacle) / 2 - 0.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[11, 6]} />
        <meshStandardMaterial map={board} roughness={0.55} metalness={0.15} />
      </mesh>
      <mesh position={[-2.6, -1.42, -4.2]}>
        <boxGeometry args={[1.6, 0.3, 1.6]} />
        <meshStandardMaterial color="#141518" roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[-2.6, -1.265, -4.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.4, 0.35]} />
        <meshBasicMaterial map={scalerTxt} transparent />
      </mesh>
      <Receptacle z={Z.receptacle} />
    </group>
  );
}

/** HDMI type-A receptacle: stamped steel shell, plastic tongue, 19 gold contacts. */
function Receptacle({ z }: { z: number }) {
  const steel = { color: "#c8ccd4", metalness: 1, roughness: 0.28 };
  const W = 2.9;
  const H = 1.25;
  return (
    <group position={[0, 0, z]}>
      {[
        [0, H / 2 + 0.06, W + 0.12, 0.12],
        [0, -H / 2 - 0.06, W + 0.12, 0.12],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0]}>
          <boxGeometry args={[w, h, 1.6]} />
          <meshStandardMaterial {...steel} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * (W + 0.12)) / 2, 0, 0]}>
          <boxGeometry args={[0.12, H + 0.24, 1.6]} />
          <meshStandardMaterial {...steel} />
        </mesh>
      ))}
      <mesh position={[0, -0.32, -0.2]}>
        <boxGeometry args={[W * 0.82, 0.2, 1.2]} />
        <meshStandardMaterial color="#121212" roughness={0.6} />
      </mesh>
      {Array.from({ length: 19 }, (_, i) => (
        <mesh key={i} position={[-W * 0.38 + (i * W * 0.76) / 18, i % 2 ? -0.21 : -0.43, -0.2]}>
          <boxGeometry args={[0.06, 0.02, 1.1]} />
          <meshStandardMaterial color="#e6b84a" metalness={1} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- 2. inside the HDMI cable ---------- */

const PAIRS = [
  { name: "D2", angle: Math.PI * 0.25, colors: ["#e8e8e8", "#d23b3b"] },
  { name: "D1", angle: Math.PI * 0.75, colors: ["#e8e8e8", "#2f9c55"] },
  { name: "D0", angle: Math.PI * 1.25, colors: ["#e8e8e8", "#2f62c8"] },
  { name: "CLK", angle: Math.PI * 1.75, colors: ["#e8e8e8", "#8a5a2b"] },
];
const PAIR_R = 2.3;
const TWIST = 0.42;

function conductorPoint(angle: number, phase: number, z: number) {
  const t = (z - Z.cableIn) * TWIST + phase;
  const cx = Math.cos(angle) * PAIR_R;
  const cy = Math.sin(angle) * PAIR_R;
  return new THREE.Vector3(cx + Math.cos(t) * 0.16, cy + Math.sin(t) * 0.16, z);
}

function Cable() {
  const vis = useZRange(Z.cableOut - 6, Z.receptacle + 4);
  const L = Z.cableIn - Z.cableOut;
  const mid = (Z.cableIn + Z.cableOut) / 2;
  const braid = useMemo(
    () =>
      tex(
        64,
        64,
        (g) => {
          g.fillStyle = "#3b2414";
          g.fillRect(0, 0, 64, 64);
          // two families of copper strands woven over and under
          for (let k = 0; k < 2; k++) {
            for (let i = -64; i < 128; i += 16) {
              const grd = g.createLinearGradient(i, 0, i + 16, 0);
              grd.addColorStop(0, "#7a4a22");
              grd.addColorStop(0.5, "#e0a060");
              grd.addColorStop(1, "#7a4a22");
              g.strokeStyle = grd;
              g.lineWidth = 7;
              g.beginPath();
              if (k === 0) {
                g.moveTo(i, 0);
                g.lineTo(i + 64, 64);
              } else {
                g.moveTo(i + 64, 0);
                g.lineTo(i, 64);
              }
              g.stroke();
            }
          }
        },
        { repeat: [14, 60] },
      ),
    [],
  );
  const conductors = useMemo(
    () =>
      PAIRS.flatMap((p) =>
        [0, Math.PI].map((phase, k) => {
          const pts: THREE.Vector3[] = [];
          for (let i = 0; i <= 240; i++) pts.push(conductorPoint(p.angle, phase, THREE.MathUtils.lerp(Z.cableIn, Z.cableOut, i / 240)));
          return { curve: new THREE.CatmullRomCurve3(pts), color: p.colors[k], angle: p.angle, phase };
        }),
      ),
    [],
  );
  // differential signal: the same bit drives one conductor high and its twin low
  const pulses = useRef<THREE.InstancedMesh>(null);
  const N = 8 * 22;
  const d = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  useFrame(({ clock }) => {
    const m = pulses.current;
    if (!m || !vis.current?.visible) return;
    const time = clock.elapsedTime;
    for (let i = 0; i < N; i++) {
      const c = conductors[i % 8];
      const k = Math.floor(i / 8);
      const z = Z.cableOut + ((k / 22) * L + time * 26) % L; // towards the monitor
      const bit = ((k * 37 + Math.floor(time * 26)) >> 2) % 2;
      const high = (i % 2 === 0) === (bit === 1);
      d.position.copy(conductorPoint(c.angle, c.phase, z));
      d.scale.set(0.1, 0.1, 0.45);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      col.copy(PAIRS[Math.floor((i % 8) / 2)].name === "CLK" ? hot("#ffffff", 3) : hot(CYAN, high ? 4 : 0.4));
      m.setColorAt(i, col);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <group ref={vis}>
      {/* copper braid shield (inside of the jacket) */}
      <mesh position={[0, 0, mid]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[3.3, 3.3, L, 64, 1, true]} />
        <meshStandardMaterial map={braid} side={THREE.BackSide} metalness={0.85} roughness={0.38} color="#ffffff" />
      </mesh>
      {/* each pair has its own aluminum foil, cut open on the inner side */}
      {PAIRS.map((p) => (
        <mesh key={p.name} position={[Math.cos(p.angle) * PAIR_R, Math.sin(p.angle) * PAIR_R, mid]} rotation={[Math.PI / 2, 0, -p.angle + Math.PI / 2]}>
          <cylinderGeometry args={[0.42, 0.42, L, 32, 1, true, Math.PI * 0.35, Math.PI * 1.3]} />
          <meshStandardMaterial color="#d9dde4" metalness={1} roughness={0.22} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {conductors.map((c, i) => (
        <mesh key={i}>
          <tubeGeometry args={[c.curve, 360, 0.09, 8, false]} />
          <meshStandardMaterial color={c.color} roughness={0.42} metalness={0.05} />
        </mesh>
      ))}
      <instancedMesh ref={pulses} args={[undefined, undefined, N]}>
        <capsuleGeometry args={[0.5, 1, 4, 8]} />
        <meshBasicMaterial toneMapped={false} transparent opacity={0.9} />
      </instancedMesh>
      {/* service wires: CEC, DDC SCL/SDA, +5V, hot plug detect */}
      {[
        [0, -1.15, "#d8d8d8"],
        [-0.7, -0.95, "#e0c040"],
        [0.7, -0.95, "#3a3a3a"],
        [-1.1, -0.35, "#c03a3a"],
        [1.1, -0.35, "#3a6ad0"],
      ].map(([x, y, c], i) => (
        <mesh key={i} position={[x as number, y as number, mid]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, L, 8]} />
          <meshStandardMaterial color={c as string} roughness={0.45} />
        </mesh>
      ))}
      <group position={[0, 0, Z.gpuPort]}>
        <Receptacle z={0} />
      </group>
    </group>
  );
}

/* ---------- 3. motherboard → DDR5 module → inside a DRAM chip ---------- */

function Motherboard() {
  const vis = useZRange(Z.dimm - 0.25, Z.cableOut + 3);
  const pcb = useMemo(() => pcbTexture(9, 1024, 2048, ["DDR5_DQ[0:7]", "VDDQ", "C312 1uF", "DIMM_A1", "MCH_CLK_P/N", "R88 22R"]), []);
  const dimmTex = useMemo(() => pcbTexture(21, 2048, 512, []), []);
  const chipTxt = useMemo(() => textTex(["CC DDR5", "16Gb 6400", "2649·KR"], { color: "#9aa0ab", size: 30, bg: "#0c0c0e", w: 512, h: 384 }), []);
  const sticker = useMemo(() => textTex(["DDR5-6400 · 32GB · CL32"], { color: "#20232b", size: 30, bg: "#e9ecf2", w: 1024, h: 128 }), []);
  const caps = useMemo(() => {
    const r = prng(3);
    return Array.from({ length: 70 }, () => ({ x: (r() - 0.5) * 12, z: Z.cableOut - 1.5 - r() * 9 }));
  }, []);
  const pulses = useRef<THREE.InstancedMesh>(null);
  const d = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = pulses.current;
    if (!m || !vis.current?.visible) return;
    for (let i = 0; i < 36; i++) {
      const lane = i % 9;
      const zz = Z.cableOut - 1 - (((i / 9) * 3 + clock.elapsedTime * 9) % 12);
      d.position.set(-5.1 + lane * 1.27, -1.36, zz);
      d.scale.set(0.12, 0.04, 0.45);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={vis}>
      <mesh position={[0, -1.4, (Z.cableOut + Z.dimm) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[13, Z.cableOut - Z.dimm + 2]} />
        <meshStandardMaterial map={pcb} roughness={0.5} metalness={0.2} />
      </mesh>
      {caps.map((c, i) => (
        <group key={i} position={[c.x, -1.33, c.z]}>
          <mesh>
            <boxGeometry args={[0.32, 0.14, 0.18]} />
            <meshStandardMaterial color="#9b7a4a" roughness={0.6} />
          </mesh>
          {[-0.15, 0.15].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <boxGeometry args={[0.06, 0.15, 0.19]} />
              <meshStandardMaterial color="#d8dbe0" metalness={1} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}
      <instancedMesh ref={pulses} args={[undefined, undefined, 36]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={hot(CYAN, 3)} toneMapped={false} />
      </instancedMesh>
      {/* DDR5 module standing in its slot */}
      <group position={[0, 0.35, Z.dimm]}>
        <mesh>
          <boxGeometry args={[11.5, 3.6, 0.12]} />
          <meshStandardMaterial map={dimmTex} roughness={0.5} metalness={0.2} />
        </mesh>
        {/* gold fingers */}
        {Array.from({ length: 48 }, (_, i) => (
          <mesh key={i} position={[-5.5 + i * 0.234, -1.62, 0.07]}>
            <boxGeometry args={[0.16, 0.32, 0.01]} />
            <meshStandardMaterial color="#e6b84a" metalness={1} roughness={0.22} />
          </mesh>
        ))}
        {[-4.2, -2.1, 0, 2.1, 4.2].map((x) => (
          <group key={x} position={[x, 0.15, 0.14]}>
            <mesh>
              <boxGeometry args={[1.7, 1.25, 0.16]} />
              <meshStandardMaterial color="#0c0c0e" roughness={0.45} metalness={0.15} />
            </mesh>
            <mesh position={[0, 0, 0.081]}>
              <planeGeometry args={[1.55, 1.16]} />
              <meshBasicMaterial map={chipTxt} transparent />
            </mesh>
          </group>
        ))}
        {/* power management IC */}
        <mesh position={[5.1, 1.2, 0.12]}>
          <boxGeometry args={[0.6, 0.6, 0.12]} />
          <meshStandardMaterial color="#1b1b1f" roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.45, 0.15]}>
          <planeGeometry args={[3.2, 0.45]} />
          <meshBasicMaterial map={sticker} />
        </mesh>
      </group>
    </group>
  );
}

const COLS = 32;
const ROWS = 16;

/** Inside the DRAM chip: 1T1C cells on word lines and bit lines, row activate, column read, burst. */
function DramArray() {
  // the memory array closes once the burst has left: the camera does not fly through the capacitors
  const vis = useZRange(Z.array + 0.3, Z.dimm - 0.2, () => {
    const u = progress().u;
    return u > 0.605 && u < 0.95;
  });
  const cells = useRef<THREE.InstancedMesh>(null);
  const burst = useRef<THREE.InstancedMesh>(null);
  const wl = useRef<THREE.MeshBasicMaterial>(null);
  const sa = useRef<THREE.MeshBasicMaterial>(null);
  const d = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const rowTag = useMemo(() => textTex(["WL 0x1A4  ACTIVATE"], { color: "#b4a9ff", size: 30, w: 512, h: 64 }), []);
  const colTag = useMemo(() => textTex(["CSL 0x30  READ"], { color: "#22d3ee", size: 30, w: 512, h: 64 }), []);
  const lines = useMemo(
    () =>
      tex(
        64,
        64,
        (g) => {
          g.fillStyle = "#0a0c14";
          g.fillRect(0, 0, 64, 64);
          g.fillStyle = "#3a4256";
          g.fillRect(0, 30, 64, 4); // word line (polysilicon)
          g.fillStyle = "#6b5a3a";
          g.fillRect(30, 0, 4, 64); // bit line (metal)
        },
        { repeat: [COLS, ROWS] },
      ),
    [],
  );
  const placed = useRef(false);
  const SP = 0.3;
  const ROW = 9;
  const COL0 = 12;
  const W = COLS * SP;
  const H = ROWS * SP;
  useFrame(() => {
    const u = progress().u;
    const m = cells.current;
    const b = burst.current;
    if (!m || !b || !vis.current?.visible) return;
    const t = stationT(u, "ram");
    // the RAM station starts on the motherboard: the array's events happen in its second half
    const a = clamp01((t - 0.45) / 0.55);
    const activate = a > 0.1;
    const read = a > 0.4;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        if (!placed.current) {
          d.position.set((c - (COLS - 1) / 2) * SP, (r - (ROWS - 1) / 2) * SP, Z.array + 0.09);
          d.rotation.set(Math.PI / 2, 0, 0);
          d.scale.setScalar(1);
          d.updateMatrix();
          m.setMatrixAt(i, d.matrix);
        }
        const inRow = r === ROW;
        const inCol = inRow && c >= COL0 && c < COL0 + 8;
        if (inCol && read) col.copy(CYAN).multiplyScalar(2);
        else if (inRow && activate) col.copy(VIOLET).multiplyScalar(1.6);
        else col.setRGB(0.12, 0.14, 0.2);
        m.setColorAt(i, col);
      }
    if (!placed.current) m.instanceMatrix.needsUpdate = true;
    placed.current = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (wl.current) wl.current.opacity = activate ? 0.9 : 0;
    if (sa.current) sa.current.color.copy(activate ? hot(VIOLET, 1.4) : new THREE.Color("#1a1d2e"));
    const bt = clamp01((a - 0.6) / 0.4);
    for (let i = 0; i < 16; i++) {
      const x = (COL0 + (i % 8) - (COLS - 1) / 2) * SP;
      d.position.set(x * (1 - bt), (ROW - (ROWS - 1) / 2) * SP * (1 - bt) - bt * 2.2, Z.array + 0.2 + bt * 0.8 - Math.floor(i / 8) * 0.25);
      d.rotation.set(0, 0, 0);
      d.scale.setScalar(bt > 0 && bt < 1 ? 0.09 : 0.0001);
      d.updateMatrix();
      b.setMatrixAt(i, d.matrix);
    }
    b.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={vis}>
      <mesh position={[0, 0, Z.array]}>
        <planeGeometry args={[W + 1, H + 1]} />
        <meshStandardMaterial map={lines} roughness={0.5} metalness={0.6} />
      </mesh>
      {/* storage capacitors */}
      <instancedMesh ref={cells} args={[undefined, undefined, ROWS * COLS]}>
        <cylinderGeometry args={[0.07, 0.07, 0.18, 10]} />
        <meshStandardMaterial roughness={0.3} metalness={0.5} toneMapped={false} />
      </instancedMesh>
      {/* the active word line */}
      <mesh position={[0, (ROW - (ROWS - 1) / 2) * SP, Z.array + 0.03]}>
        <planeGeometry args={[W, 0.05]} />
        <meshBasicMaterial ref={wl} color={hot(VIOLET, 3)} transparent opacity={0} toneMapped={false} />
      </mesh>
      {/* row decoder and sense amplifiers */}
      <mesh position={[-W / 2 - 0.45, 0, Z.array + 0.1]}>
        <boxGeometry args={[0.4, H, 0.15]} />
        <meshStandardMaterial color="#1a1d2e" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, -H / 2 - 0.4, Z.array + 0.1]}>
        <boxGeometry args={[W, 0.35, 0.15]} />
        <meshBasicMaterial ref={sa} color="#1a1d2e" toneMapped={false} />
      </mesh>
      <mesh position={[-W / 2 - 0.45 - 1.25, (ROW - (ROWS - 1) / 2) * SP, Z.array + 0.1]}>
        <planeGeometry args={[2.4, 0.3]} />
        <meshBasicMaterial map={rowTag} transparent toneMapped={false} />
      </mesh>
      <mesh position={[(COL0 + 3.5 - (COLS - 1) / 2) * SP, -H / 2 - 0.9, Z.array + 0.1]}>
        <planeGeometry args={[2.4, 0.3]} />
        <meshBasicMaterial map={colTag} transparent toneMapped={false} />
      </mesh>
      <instancedMesh ref={burst} args={[undefined, undefined, 16]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={hot(CYAN, 5)} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/* ---------- 4. CPU: heat spreader → die → caches → pipeline ---------- */

function dieTexture() {
  return tex(1536, 1024, (g, w, h) => {
    const r = prng(77);
    g.fillStyle = "#0c0a14";
    g.fillRect(0, 0, w, h);
    const block = (x: number, y: number, bw: number, bh: number, hue: number, dense: number) => {
      const grd = g.createLinearGradient(x, y, x + bw, y + bh);
      grd.addColorStop(0, `hsl(${hue},45%,${22 + r() * 10}%)`);
      grd.addColorStop(1, `hsl(${hue + 40},55%,${16 + r() * 10}%)`);
      g.fillStyle = grd;
      g.fillRect(x, y, bw, bh);
      // standard cells / SRAM bit cells as a fine texture
      g.fillStyle = `hsla(${hue + 20},60%,70%,0.12)`;
      for (let i = 0; i < dense; i++) g.fillRect(x + r() * bw, y + r() * bh, 2, 2);
      g.strokeStyle = "rgba(255,255,255,0.08)";
      g.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
    };
    // 8 cores in two rows, L3 slices in the middle band, memory controller and I/O on the edges
    for (let row = 0; row < 2; row++)
      for (let c = 0; c < 4; c++) {
        const x = 120 + c * 330;
        const y = row ? 610 : 80;
        block(x, y, 300, 330, 250 + c * 12, 1400);
        block(x + 14, y + 14, 120, 140, 190, 600); // L2
        block(x + 150, y + 14, 136, 70, 30, 300); // FPU / vector units (AES-NI lives here)
        block(x + 150, y + 96, 136, 70, 320, 300); // integer units
        block(x + 14, y + 170, 272, 146, 260, 900); // front end, schedulers
      }
    for (let c = 0; c < 8; c++) block(120 + c * 165, 425, 150, 170, 210, 2200); // L3 slices
    block(20, 80, 80, 860, 140, 400); // DDR5 memory controller
    block(w - 100, 80, 80, 860, 30, 400); // PCIe / I/O
    // thin-film iridescence of the silicon
    const ir = g.createLinearGradient(0, 0, w, h);
    ir.addColorStop(0, "rgba(120,80,255,0.12)");
    ir.addColorStop(0.5, "rgba(30,220,200,0.08)");
    ir.addColorStop(1, "rgba(255,170,60,0.1)");
    g.fillStyle = ir;
    g.fillRect(0, 0, w, h);
  });
}

const STAGES = ["FETCH", "DECODE", "EXECUTE", "MEMORY", "WRITE-BACK"];

function Cpu() {
  const pkg = useZRange(Z.die - 0.5, Z.array + 2.5);
  const lid = useRef<THREE.Mesh>(null);
  const die = useZRange(Z.die - 0.15, Z.ihs + 4);
  const core = useZRange(Z.pipeline + 0.6, Z.die - 0.1);
  const ihsTex = useMemo(
    () =>
      tex(512, 512, (g) => {
        const r = prng(12);
        g.fillStyle = "#b9bec7";
        g.fillRect(0, 0, 512, 512);
        // brushed nickel
        for (let i = 0; i < 2600; i++) {
          g.fillStyle = `rgba(${r() < 0.5 ? 255 : 90},${r() < 0.5 ? 255 : 95},${r() < 0.5 ? 255 : 105},0.06)`;
          g.fillRect(0, r() * 512, 512, 1);
        }
        g.fillStyle = "rgba(40,44,52,0.85)";
        g.font = "600 34px ui-monospace, Menlo, monospace";
        g.textAlign = "center";
        ["CODICE CHIARO", "CC-X1 · 8C/16T", "3.8 GHz · AES-NI", "2649 · ITALY"].forEach((l, i) => g.fillText(l, 256, 170 + i * 52));
      }),
    [],
  );
  const dieTex = useMemo(() => dieTexture(), []);
  const sram = useMemo(
    () =>
      tex(
        32,
        32,
        (g) => {
          g.fillStyle = "#11141f";
          g.fillRect(0, 0, 32, 32);
          g.fillStyle = "#3d4a72";
          g.fillRect(3, 3, 11, 11);
          g.fillRect(18, 18, 11, 11);
          g.fillStyle = "#6a5a3a";
          g.fillRect(0, 15, 32, 2);
        },
        { repeat: [40, 12] },
      ),
    [],
  );
  const cacheLabels = useMemo(() => ["L3 · 32 MB", "L2 · 1 MB", "L1d · 48 KB"].map((l) => textTex([l], { color: "#9fb0ff", size: 44, w: 512, h: 96 })), []);
  const stageTex = useMemo(() => STAGES.map((s) => textTex([s], { color: "#dfe5ff", size: 36, w: 512, h: 96 })), []);
  const instrTex = useMemo(() => textTex(["VAESDEC xmm1, xmm2"], { color: "#ffffff", size: 40, w: 768, h: 96 }), []);
  const stageMats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const instr = useRef<THREE.Mesh>(null);
  const line = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    // delid: when the camera gets close, the heat spreader lifts off and reveals the die
    if (lid.current) {
      const k = clamp01((progress().u - 0.62) / 0.06);
      lid.current.position.set(0, ease(k) * 7, Z.ihs + ease(k) * 1.5);
      lid.current.rotation.x = -ease(k) * 0.9;
    }
    const t = stationT(progress().u, "cpu");
    const p = clamp01((t - 0.62) / 0.38);
    const stage = Math.min(4, Math.floor(p * 5));
    stageMats.current.forEach((m, i) => {
      if (!m) return;
      m.emissive.copy(i === stage && p > 0 ? CYAN : new THREE.Color("#000"));
      m.emissiveIntensity = i === stage && p > 0 ? 1.6 : 0;
    });
    if (instr.current) {
      instr.current.visible = p > 0;
      instr.current.position.set((stage - 2) * 2.25, 0.35, Z.pipeline + 0.3);
    }
    // a cache line travels ahead of the camera through L3 → L2 → L1
    if (line.current) {
      const z = camera.position.z - 2.2;
      line.current.position.set(0, -0.2, z);
      line.current.visible = z < Z.l3 && z > Z.l1 - 1.5;
    }
  });
  const walls = [
    { z0: Z.l3, z1: Z.l2, half: 2.6, label: 0 },
    { z0: Z.l2, z1: Z.l1, half: 1.9, label: 1 },
    { z0: Z.l1, z1: Z.l1 - 2, half: 1.3, label: 2 },
  ];
  return (
    <>
      <group ref={pkg}>
        {/* substrate and integrated heat spreader */}
        <mesh position={[0, 0, Z.die - 0.35]}>
          <boxGeometry args={[11, 8, 0.25]} />
          <meshStandardMaterial color="#1d4a2e" roughness={0.6} />
        </mesh>
        <mesh ref={lid} position={[0, 0, Z.ihs]}>
          <boxGeometry args={[6.4, 6.4, 0.35]} />
          <meshStandardMaterial map={ihsTex} metalness={0.95} roughness={0.32} />
        </mesh>
      </group>
      <group ref={die}>
        <mesh position={[0, 0, Z.die]}>
          <planeGeometry args={[9, 6]} />
          <meshStandardMaterial map={dieTex} metalness={0.35} roughness={0.3} emissive="#ffffff" emissiveMap={dieTex} emissiveIntensity={0.75} />
        </mesh>
      </group>
      <group ref={core}>
        {walls.map((w, i) => (
          <group key={i}>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * w.half, 0, (w.z0 + w.z1) / 2]} rotation={[0, (-s * Math.PI) / 2, 0]}>
                <planeGeometry args={[w.z0 - w.z1, 3]} />
                <meshStandardMaterial map={sram} metalness={0.6} roughness={0.35} side={THREE.DoubleSide} />
              </mesh>
            ))}
            <mesh position={[0, -1.3, w.z0 - 0.3]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[2.2, 0.42]} />
              <meshBasicMaterial map={cacheLabels[w.label]} transparent toneMapped={false} />
            </mesh>
          </group>
        ))}
        <mesh ref={line}>
          <boxGeometry args={[0.9, 0.12, 0.12]} />
          <meshBasicMaterial color={hot(CYAN, 4)} toneMapped={false} />
        </mesh>
        {STAGES.map((s, i) => (
          <group key={s} position={[(i - 2) * 2.25, -0.75, Z.pipeline]}>
            <mesh>
              <boxGeometry args={[2, 1, 0.5]} />
              <meshStandardMaterial ref={(m) => void (stageMats.current[i] = m)} color="#1c2033" metalness={0.55} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0, 0.26]}>
              <planeGeometry args={[1.8, 0.34]} />
              <meshBasicMaterial map={stageTex[i]} transparent toneMapped={false} />
            </mesh>
          </group>
        ))}
        <mesh ref={instr}>
          <planeGeometry args={[2.6, 0.32]} />
          <meshBasicMaterial map={instrTex} transparent toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}

/* ---------- 5. AES-NI: inverse rounds on the 4×4 state (decrypting the TLS record) ---------- */

function Aes() {
  const vis = useZRange(Z.aes + 0.6, Z.pipeline + 8);
  const bytes = useMemo(() => Array.from({ length: 16 }, (_, i) => ((i * 73 + 41) % 256).toString(16).padStart(2, "0").toUpperCase()), []);
  const texs = useMemo(() => bytes.map((b) => textTex([b], { color: "#e8f7ff", size: 64, w: 128, h: 128 })), [bytes]);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const mats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const key = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!vis.current?.visible) return;
    const t = stationT(progress().u, "aes");
    const step = Math.min(3, Math.floor(t * 4));
    const st = (t * 4) % 1;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        const i = r * 4 + c;
        const g = groups.current[i];
        const m = mats.current[i];
        if (!g || !m) continue;
        // InvShiftRows: row r rotates right by r positions
        const shift = r * (step === 0 ? ease(st) : 1);
        const cc = (c + shift) % 4;
        g.position.set((cc - 1.5) * 1.12, (1.5 - r) * 1.12, Z.aes);
        g.rotation.x = step === 1 ? ease(st) * Math.PI * 2 : 0; // InvSubBytes
        const mix = step === 3 && Math.floor(st * 4) === c; // InvMixColumns
        g.scale.setScalar(mix ? 1.15 : 1);
        m.emissive.copy(step === 2 ? CYAN : mix ? CYAN : VIOLET);
        m.emissiveIntensity = step === 2 ? 0.25 + (1 - st) * 0.9 : mix ? 1.1 : 0.22;
      }
    if (key.current) {
      key.current.visible = step === 2; // AddRoundKey: the round key is XORed in
      key.current.position.z = Z.aes + 1.6 - st * 3.2;
    }
  });
  return (
    <group ref={vis}>
      <mesh position={[0, 0, Z.aes - 0.3]}>
        <boxGeometry args={[5.6, 5.6, 0.2]} />
        <meshStandardMaterial color="#10131f" metalness={0.7} roughness={0.35} />
      </mesh>
      {bytes.map((_, i) => (
        <group key={i} ref={(g) => void (groups.current[i] = g)}>
          <mesh>
            <boxGeometry args={[1, 1, 0.22]} />
            <meshStandardMaterial ref={(m) => void (mats.current[i] = m)} color="#202542" metalness={0.6} roughness={0.3} emissive={VIOLET} emissiveIntensity={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.115]}>
            <planeGeometry args={[0.78, 0.78]} />
            <meshBasicMaterial map={texs[i]} transparent toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh ref={key} position={[0, 0, Z.aes]}>
        <planeGeometry args={[5, 5]} />
        <meshBasicMaterial color={hot(CYAN, 1)} transparent opacity={0.1} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/* ---------- depth cues: dust and electrons drifting past the lens ---------- */

function Dust() {
  const N = 500;
  const seeds = useMemo(() => {
    const r = prng(99);
    return Array.from({ length: N }, () => ({ a: r() * Math.PI * 2, rad: 0.6 + r() * 2.8, z: r() * 30, s: r() }));
  }, []);
  const positions = useMemo(() => new Float32Array(N * 3), []);
  const geo = useRef<THREE.BufferGeometry>(null);
  useFrame(({ camera, clock }) => {
    if (!geo.current) return;
    const pos = geo.current.attributes.position as THREE.BufferAttribute;
    const cz = camera.position.z;
    seeds.forEach((p, i) => {
      // world-fixed particles in a 30-unit window that wraps ahead of the camera: they stream past the lens
      const z = cz - ((((cz - p.z) % 30) + 30) % 30) - 0.5;
      pos.setXYZ(i, Math.cos(p.a + clock.elapsedTime * 0.1 * p.s) * p.rad, Math.sin(p.a + clock.elapsedTime * 0.1 * p.s) * p.rad, z);
    });
    pos.needsUpdate = true;
  });
  return (
    <points frustumCulled={false}>
      <bufferGeometry ref={geo}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.025} color={hot("#9fb6ff", 1.6)} transparent opacity={0.55} depthWrite={false} toneMapped={false} />
    </points>
  );
}

/** A light that travels with the camera, like a torch inside the machine. */
function CameraLight() {
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ camera }) => {
    light.current?.position.set(camera.position.x + 0.6, camera.position.y + 0.8, camera.position.z + 0.5);
  });
  return <pointLight ref={light} intensity={22} distance={16} decay={1.6} color="#dfe6ff" />;
}

/** Compiles shaders and uploads textures once after load, so the first journey does not stutter. */
function Prewarm() {
  const done = useRef(false);
  useFrame(({ gl, scene, camera }) => {
    if (done.current) return;
    done.current = true;
    scene.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (mat && "map" in mat && mat.map) gl.initTexture(mat.map);
    });
    gl.compile(scene, camera);
  });
  return null;
}

export function Stations() {
  return (
    <>
      <ambientLight intensity={0.25} />
      <CameraLight />
      {/* procedural studio lighting for reflections on metal (no image download) */}
      <Environment resolution={64} frames={1} environmentIntensity={0.6}>
        <Lightformer form="rect" intensity={1.4} color="#e8ecff" position={[-5, 4, 2]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#bfeefa" position={[5, -3, -3]} scale={[6, 2, 1]} />
        <Lightformer form="ring" intensity={1} color="#ffffff" position={[0, 6, -6]} scale={4} />
      </Environment>
      <fogExp2 attach="fog" args={["#02030a", 0.055]} />
      <Monitor />
      <Cable />
      <Motherboard />
      <DramArray />
      <Cpu />
      <Aes />
      <Dust />
      <Prewarm />
    </>
  );
}
