"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { DURATION, nav, STATIONS, useNav, type Piece } from "@/lib/nav";

/*
 * The journey inside the computer, rendered only during a transition.
 * The camera flies along -Z through stations that simulate what really happens:
 * the monitor's pixels and LCD layers, the HDMI cable (TMDS lanes), DRAM (activate / read / burst),
 * the CPU (cache hierarchy and pipeline) and AES (the rounds on the 4×4 state). Then it rushes back to the screen.
 */

const CYAN = new THREE.Color("#22d3ee");
const VIOLET = new THREE.Color("#8b7bff");
const WHITE = new THREE.Color("#ffffff");
const hot = (c: THREE.Color, k: number) => c.clone().multiplyScalar(k);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const local = (u: number, a: number, b: number) => clamp01((u - a) / (b - a));

/* Z of each station along the journey. */
const Z = { start: 8, screen: 0, hdmiIn: -3, hdmiOut: -30, ram: -44, cpuIn: -48, pipeline: -61, aes: -72 };

/** Camera Z for the journey progress u (full) or the short version. */
function cameraZ(u: number, mode: "full" | "short") {
  if (mode === "short") return u < 0.5 ? THREE.MathUtils.lerp(Z.start, -18, ease(u / 0.5)) : THREE.MathUtils.lerp(-18, Z.start, ease((u - 0.5) / 0.5));
  const [screen, hdmi, ram, cpu, aes, back] = STATIONS;
  if (u < screen.to) return THREE.MathUtils.lerp(Z.start, Z.hdmiIn, ease(local(u, screen.from, screen.to)));
  if (u < hdmi.to) return THREE.MathUtils.lerp(Z.hdmiIn, Z.hdmiOut, local(u, hdmi.from, hdmi.to));
  if (u < ram.to) return THREE.MathUtils.lerp(Z.hdmiOut, Z.ram + 2.6, ease(local(u, ram.from, ram.to)));
  if (u < cpu.to) return THREE.MathUtils.lerp(Z.ram + 2.6, Z.pipeline + 5, ease(local(u, cpu.from, cpu.to)));
  if (u < aes.to) return THREE.MathUtils.lerp(Z.pipeline + 5, Z.aes + 6, ease(local(u, aes.from, aes.to)));
  return THREE.MathUtils.lerp(Z.aes + 6, Z.start, Math.pow(local(u, back.from, back.to), 2.2));
}

/** Current phase timing: journey progress in [0,1] (0 before, 1 after). */
function progress() {
  const s = nav.get();
  const el = performance.now() - s.since;
  if (s.phase === "journey") return { s, u: clamp01(el / DURATION.journey[s.mode]), el };
  return { s, u: s.phase === "assemble" ? 1 : 0, el };
}

/** Shows a station only while the camera is in its stretch (no giant blocks right in front of the lens). */
function useZRange(zmin: number, zmax: number) {
  const ref = useRef<THREE.Group>(null);
  const { camera } = useThree();
  useFrame(() => {
    if (ref.current) ref.current.visible = camera.position.z > zmin && camera.position.z < zmax;
  });
  return ref;
}

/* ---------- textures drawn once ---------- */

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  t.magFilter = THREE.NearestFilter;
  return t;
}

const label = (text: string, color: string, w = 256, h = 64, size = 30) =>
  canvasTexture(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.font = `600 ${size}px ui-monospace, Menlo, monospace`;
    g.fillStyle = color;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, w / 2, h / 2);
  });

/* ---------- 1. the monitor: RGB subpixels and LCD layers ---------- */

function Screen() {
  const pixels = useMemo(
    () =>
      canvasTexture(
        12,
        12,
        (g) => {
          g.fillStyle = "#000";
          g.fillRect(0, 0, 12, 12);
          // one pixel = three vertical subpixels (R, G, B)
          g.fillStyle = "#ff2d55";
          g.fillRect(1, 1, 2, 10);
          g.fillStyle = "#2dff8a";
          g.fillRect(5, 1, 2, 10);
          g.fillStyle = "#3d7bff";
          g.fillRect(9, 1, 2, 10);
        },
        [96, 54],
      ),
    [],
  );
  const tft = useMemo(
    () =>
      canvasTexture(
        16,
        16,
        (g) => {
          g.strokeStyle = "#4b5bd6";
          g.lineWidth = 1;
          g.strokeRect(0.5, 0.5, 15, 15);
          g.fillStyle = "#9fb0ff";
          g.fillRect(2, 2, 3, 3); // thin-film transistor
        },
        [60, 34],
      ),
    [],
  );
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    const { s, u } = progress();
    if (!mat.current) return;
    // the screen shows the page dissolving, then we are inside it
    mat.current.opacity = s.phase === "break" ? 0.55 : s.phase === "journey" && u < 0.12 ? 0.9 : 0.6;
  });
  const vis = useZRange(-2.6, 30);
  return (
    <group ref={vis}>
      <mesh position={[0, 0, Z.screen]}>
        <planeGeometry args={[16, 9]} />
        <meshBasicMaterial ref={mat} map={pixels} transparent opacity={0.6} color={hot(WHITE, 1.4)} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {/* color filter → liquid crystal / TFT matrix → backlight */}
      <mesh position={[0, 0, Z.screen - 0.9]}>
        <planeGeometry args={[16, 9]} />
        <meshBasicMaterial map={tft} transparent opacity={0.55} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, Z.screen - 1.8]}>
        <planeGeometry args={[16, 9]} />
        <meshBasicMaterial color={hot(new THREE.Color("#bcd7ff"), 1.2)} transparent opacity={0.18} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/* ---------- 2. HDMI: shield, three TMDS data pairs and the clock pair ---------- */

const LANES = [
  { name: "D0", color: hot(CYAN, 3), angle: 0 },
  { name: "D1", color: hot(VIOLET, 3), angle: Math.PI / 2 },
  { name: "D2", color: hot(new THREE.Color("#60a5fa"), 3), angle: Math.PI },
  { name: "CLK", color: hot(WHITE, 2.2), angle: (3 * Math.PI) / 2 },
];

function helix(angle: number, phase: number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 160; i++) {
    const z = THREE.MathUtils.lerp(Z.hdmiIn, Z.hdmiOut, i / 160);
    const t = i * 0.55 + phase;
    const cx = Math.cos(angle) * 1.75;
    const cy = Math.sin(angle) * 1.75;
    pts.push(new THREE.Vector3(cx + Math.cos(t) * 0.11, cy + Math.sin(t) * 0.11, z));
  }
  return new THREE.CatmullRomCurve3(pts);
}

function Hdmi() {
  const pairs = useMemo(() => LANES.flatMap((l) => [helix(l.angle, 0), helix(l.angle, Math.PI)].map((c) => ({ c, l }))), []);
  const shield = useMemo(
    () =>
      canvasTexture(
        32,
        32,
        (g) => {
          g.strokeStyle = "#3a4a8a";
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(32, 32);
          g.moveTo(32, 0);
          g.lineTo(0, 32);
          g.stroke();
        },
        [24, 40],
      ),
    [],
  );
  // TMDS symbols: 10-bit characters running from the computer to the monitor
  const symbols = useRef<THREE.InstancedMesh>(null);
  const N = 4 * 26;
  const d = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = symbols.current;
    if (!m) return;
    const time = clock.elapsedTime;
    for (let i = 0; i < N; i++) {
      const lane = LANES[i % 4];
      const k = Math.floor(i / 4);
      const len = Z.hdmiIn - Z.hdmiOut;
      const z = Z.hdmiOut + ((k / 26) * len + time * 22) % len;
      const on = lane.name === "CLK" ? 1 : (k * 7 + i) % 3 !== 0 ? 1 : 0.25; // 8b/10b: a varying bit pattern
      d.position.set(Math.cos(lane.angle) * 1.75, Math.sin(lane.angle) * 1.75, z);
      d.scale.set(0.09, 0.09, lane.name === "CLK" ? 0.25 : 0.45 * on);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      m.setColorAt(i, lane.color);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  const vis = useZRange(Z.hdmiOut - 4, 3);
  return (
    <group ref={vis}>
      <mesh position={[0, 0, (Z.hdmiIn + Z.hdmiOut) / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[2.6, 2.6, Z.hdmiIn - Z.hdmiOut, 48, 1, true]} />
        <meshBasicMaterial map={shield} side={THREE.BackSide} transparent opacity={0.55} />
      </mesh>
      {pairs.map(({ c, l }, i) => (
        <mesh key={i}>
          <tubeGeometry args={[c, 320, 0.022, 6, false]} />
          <meshBasicMaterial color={l.color.clone().multiplyScalar(0.35)} toneMapped={false} />
        </mesh>
      ))}
      <instancedMesh ref={symbols} args={[undefined, undefined, N]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {/* connectors */}
      {[Z.hdmiIn, Z.hdmiOut].map((z) => (
        <mesh key={z} position={[0, 0, z]}>
          <torusGeometry args={[2.6, 0.08, 8, 64]} />
          <meshBasicMaterial color={hot(CYAN, 1.6)} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- 3. DRAM: row activate, column read, burst ---------- */

const COLS = 24;
const ROWS = 12;

function Ram() {
  const cells = useRef<THREE.InstancedMesh>(null);
  const burst = useRef<THREE.InstancedMesh>(null);
  const d = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const rowTag = useMemo(() => label("ROW 0x1A4", "#22d3ee"), []);
  const colTag = useMemo(() => label("COL 0x30", "#8b7bff"), []);
  const ROW = 7;
  const COL0 = 9;
  useEffect(() => {
    const m = cells.current;
    if (!m) return;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        d.position.set((c - (COLS - 1) / 2) * 0.42, (r - (ROWS - 1) / 2) * 0.42, Z.ram);
        d.scale.setScalar(0.3);
        d.updateMatrix();
        m.setMatrixAt(r * COLS + c, d.matrix);
      }
    m.instanceMatrix.needsUpdate = true;
  }, [d]);
  useFrame(() => {
    const m = cells.current;
    const b = burst.current;
    if (!m || !b) return;
    const { u } = progress();
    const t = local(u, STATIONS[2].from, STATIONS[2].to); // RAM station progress
    const activate = t > 0.15; // the word line opens the whole row into the sense amplifiers
    const read = t > 0.45; // the column decoder selects 8 cells
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const inRow = r === ROW;
        const inCol = inRow && c >= COL0 && c < COL0 + 8;
        if (inCol && read) col.copy(CYAN).multiplyScalar(4);
        else if (inRow && activate) col.copy(VIOLET).multiplyScalar(1.6);
        else col.setRGB(0.07, 0.09, 0.18);
        m.setColorAt(r * COLS + c, col);
      }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    // burst: 8 transfers leave on the data bus towards the CPU (forward, away from the camera)
    const bt = clamp01((t - 0.6) / 0.4);
    for (let i = 0; i < 8; i++) {
      const x = (COL0 + i - (COLS - 1) / 2) * 0.42;
      d.position.set(x * (1 - bt), ((ROW - (ROWS - 1) / 2) * 0.42) * (1 - bt), Z.ram - bt * 6 - i * 0.25 * bt);
      d.scale.setScalar(bt > 0 ? 0.16 : 0.0001);
      d.updateMatrix();
      b.setMatrixAt(i, d.matrix);
    }
    b.instanceMatrix.needsUpdate = true;
  });
  const vis = useZRange(Z.ram + 0.4, -12);
  return (
    <group ref={vis}>
      {/* the DIMM module under the array */}
      <mesh position={[0, -3.2, Z.ram + 4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 10]} />
        <meshBasicMaterial color="#0c1430" />
      </mesh>
      {[-5, -2.5, 0, 2.5, 5].map((x) => (
        <mesh key={x} position={[x, -3.05, Z.ram + 4]}>
          <boxGeometry args={[1.8, 0.25, 1.2]} />
          <meshBasicMaterial color="#1a2140" />
        </mesh>
      ))}
      <instancedMesh ref={cells} args={[undefined, undefined, ROWS * COLS]}>
        <boxGeometry args={[1, 1, 0.4]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={burst} args={[undefined, undefined, 8]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={hot(CYAN, 5)} toneMapped={false} />
      </instancedMesh>
      {/* row decoder (left) and sense amplifiers (bottom) */}
      <mesh position={[-(COLS / 2) * 0.42 - 0.6, 0, Z.ram]}>
        <boxGeometry args={[0.3, ROWS * 0.42, 0.3]} />
        <meshBasicMaterial color={hot(VIOLET, 0.8)} toneMapped={false} />
      </mesh>
      <mesh position={[0, -(ROWS / 2) * 0.42 - 0.5, Z.ram]}>
        <boxGeometry args={[COLS * 0.42, 0.3, 0.3]} />
        <meshBasicMaterial color={hot(CYAN, 0.6)} toneMapped={false} />
      </mesh>
      <mesh position={[-(COLS / 2) * 0.42 - 1.9, (ROW - (ROWS - 1) / 2) * 0.42, Z.ram]}>
        <planeGeometry args={[2, 0.5]} />
        <meshBasicMaterial map={rowTag} transparent toneMapped={false} />
      </mesh>
      <mesh position={[(COL0 + 3.5 - (COLS - 1) / 2) * 0.42, -(ROWS / 2) * 0.42 - 1.1, Z.ram]}>
        <planeGeometry args={[2, 0.5]} />
        <meshBasicMaterial map={colTag} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ---------- 4. CPU: L3 → L2 → L1, then the pipeline ---------- */

const STAGES = ["FETCH", "DECODE", "EXECUTE", "MEMORY", "WRITE"];

function Cpu() {
  const caches = useMemo(
    () => [
      { name: "L3", size: 9, z0: Z.cpuIn, z1: Z.pipeline + 1, color: VIOLET },
      { name: "L2", size: 5.5, z0: Z.cpuIn - 4, z1: Z.pipeline + 1, color: new THREE.Color("#60a5fa") },
      { name: "L1", size: 3, z0: Z.cpuIn - 8, z1: Z.pipeline + 1, color: CYAN },
    ],
    [],
  );
  const tags = useMemo(() => caches.map((c) => label(c.name, `#${c.color.getHexString()}`, 128, 64, 40)), [caches]);
  const stageTags = useMemo(() => STAGES.map((s) => label(s, "#e2e8ff", 256, 64, 28)), []);
  const stageMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const token = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const { u } = progress();
    const t = local(u, STATIONS[3].from, STATIONS[3].to);
    // the instruction moves through the stages, one per tick
    const stage = Math.min(STAGES.length - 1, Math.floor(clamp01((t - 0.35) / 0.6) * STAGES.length));
    stageMats.current.forEach((m, i) => m && m.color.copy(i === stage && t > 0.35 ? hot(CYAN, 3) : hot(VIOLET, 0.5)));
    if (token.current) {
      const x = (stage - 2) * 2.1;
      token.current.position.set(t > 0.35 ? x : 0, 0.05, Z.pipeline);
      token.current.visible = t > 0.3;
    }
  });
  const vis = useZRange(Z.pipeline + 0.6, -30);
  return (
    <group ref={vis}>
      {caches.map((c, i) => (
        <group key={c.name}>
          <mesh position={[0, 0, (c.z0 + c.z1) / 2]}>
            <boxGeometry args={[c.size * 1.6, c.size, c.z0 - c.z1]} />
            <meshBasicMaterial color={hot(c.color, 0.9)} wireframe transparent opacity={0.35} toneMapped={false} />
          </mesh>
          <mesh position={[-c.size * 0.8 + 0.6, c.size / 2 - 0.4, c.z0]}>
            <planeGeometry args={[1, 0.5]} />
            <meshBasicMaterial map={tags[i]} transparent toneMapped={false} />
          </mesh>
        </group>
      ))}
      {STAGES.map((s, i) => (
        <group key={s} position={[(i - 2) * 2.1, -0.9, Z.pipeline]}>
          <mesh>
            <boxGeometry args={[1.8, 1, 0.4]} />
            <meshBasicMaterial ref={(m) => void (stageMats.current[i] = m)} color={hot(VIOLET, 0.5)} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 0.21]}>
            <planeGeometry args={[1.7, 0.42]} />
            <meshBasicMaterial map={stageTags[i]} transparent toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh ref={token}>
        <octahedronGeometry args={[0.25, 0]} />
        <meshBasicMaterial color={hot(WHITE, 4)} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ---------- 5. AES: SubBytes, ShiftRows, MixColumns, AddRoundKey on the 4×4 state ---------- */

const AES_STEPS = ["SubBytes", "ShiftRows", "MixColumns", "AddRoundKey"];

function Aes() {
  const bytes = useMemo(() => Array.from({ length: 16 }, (_, i) => ((i * 73 + 41) % 256).toString(16).padStart(2, "0").toUpperCase()), []);
  const tex = useMemo(() => bytes.map((b) => label(b, "#ffffff", 128, 128, 56)), [bytes]);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const key = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const { u } = progress();
    const t = local(u, STATIONS[4].from, STATIONS[4].to);
    const step = Math.min(3, Math.floor(t * 4));
    const st = (t * 4) % 1;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        const i = r * 4 + c;
        const g = groups.current[i];
        const m = mats.current[i];
        if (!g || !m) continue;
        // ShiftRows: row r rotates left by r positions
        const shift = step >= 1 ? r * (step === 1 ? ease(st) : 1) : 0;
        let cc = (c - shift) % 4;
        if (cc < -0.5) cc += 4;
        g.position.set((cc - 1.5) * 1.15, (1.5 - r) * 1.15, Z.aes);
        // SubBytes: every byte is substituted (the cube flips)
        g.rotation.x = step === 0 ? ease(st) * Math.PI : 0;
        // MixColumns: one column at a time is mixed
        const mix = step === 2 && Math.floor(st * 4) === c;
        g.scale.setScalar(mix ? 1.18 : 1);
        m.color.copy(step === 3 ? hot(CYAN, 0.8 + (1 - st) * 1.1) : mix ? hot(CYAN, 1.6) : hot(VIOLET, 0.75));
      }
    // AddRoundKey: the round key sweeps through the state (XOR)
    if (key.current) {
      key.current.visible = step === 3;
      key.current.position.z = Z.aes + 2 - st * 4;
    }
  });
  const vis = useZRange(Z.aes + 0.6, Z.pipeline + 8);
  return (
    <group ref={vis}>
      {bytes.map((_, i) => (
        <group key={i} ref={(g) => void (groups.current[i] = g)}>
          <mesh>
            <boxGeometry args={[1, 1, 0.3]} />
            <meshBasicMaterial ref={(m) => void (mats.current[i] = m)} color={hot(VIOLET, 0.9)} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 0.16]}>
            <planeGeometry args={[0.8, 0.8]} />
            <meshBasicMaterial map={tex[i]} transparent toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh ref={key} position={[0, 0, Z.aes]}>
        <planeGeometry args={[5, 5]} />
        <meshBasicMaterial color={hot(CYAN, 1)} transparent opacity={0.12} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/* ---------- particles: the page that breaks, the signal, the page that assembles ---------- */

const MAX = 2200;

function Particles() {
  const { camera, size } = useThree();
  const pts = useRef<THREE.Points>(null);
  const init = useMemo(
    () => ({
      pos: new Float32Array(MAX * 3),
      col: new Float32Array(MAX * 3),
      from: new Float32Array(MAX * 3),
      to: new Float32Array(MAX * 3),
      seed: Float32Array.from({ length: MAX * 3 }, (_, i) => Math.sin(i * 12.9898) * 43758.5453 - Math.floor(Math.sin(i * 12.9898) * 43758.5453) - 0.5),
    }),
    [],
  );
  const buf = useRef({ ...init, n: 0, run: -1, targetRun: -1 });
  const mat = useRef<THREE.PointsMaterial>(null);

  const toWorld = (p: Piece, dist: number, out: Float32Array, j: number) => {
    const v = new THREE.Vector3((p.x / size.width) * 2 - 1, -(p.y / size.height) * 2 + 1, 0.5).unproject(camera);
    v.sub(camera.position).normalize().multiplyScalar(dist).add(camera.position);
    out[j] = v.x;
    out[j + 1] = v.y;
    out[j + 2] = v.z;
  };

  useFrame(({ clock }) => {
    const b = buf.current;
    const s = nav.get();
    const p = pts.current;
    if (!p || !mat.current) return;
    if (s.burst && b.run !== s.run) {
      b.run = s.run;
      b.n = Math.min(MAX, s.burst.length);
      s.burst.slice(0, b.n).forEach((q, i) => {
        toWorld(q, 6, b.from, i * 3);
        b.col.set([q.r * 1.3, q.g * 1.4, q.b * 1.6], i * 3);
      });
      p.geometry.attributes.color.needsUpdate = true;
    }
    if (s.target && b.targetRun !== s.run) {
      b.targetRun = s.run;
      for (let i = 0; i < b.n; i++) toWorld(s.target[i % s.target.length], 6, b.to, i * 3);
    }
    p.geometry.setDrawRange(0, b.n);
    const el = performance.now() - s.since;
    const time = clock.elapsedTime;
    const cz = camera.position.z;
    for (let i = 0; i < b.n; i++) {
      const j = i * 3;
      const sx = b.seed[j];
      const sy = b.seed[j + 1];
      const sz = b.seed[j + 2];
      let x: number, y: number, z: number;
      if (s.phase === "break") {
        // pieces are sucked into the center of the screen
        const k = ease(clamp01(el / DURATION.break[s.mode] - (sz + 0.5) * 0.3));
        x = b.from[j] * (1 - k) + sx * 0.6 * k;
        y = b.from[j + 1] * (1 - k) + sy * 0.4 * k;
        z = b.from[j + 2] + (Z.screen + 0.3 - b.from[j + 2]) * k;
      } else if (s.phase === "journey") {
        // the signal travels just ahead of the camera, spiraling like data on a lane
        const a = time * 6 + i * 0.37;
        const rad = 0.08 + Math.abs(sx) * 0.32;
        x = Math.cos(a) * rad;
        y = Math.sin(a) * rad - 0.35;
        z = cz - 3.5 - (sz + 0.5) * 6;
      } else {
        // the new page assembles out of the stream
        const k = ease(clamp01(el / DURATION.assemble[s.mode] - (sz + 0.5) * 0.25));
        const sx0 = Math.cos(time * 6 + i * 0.37) * (0.08 + Math.abs(sx) * 0.32);
        const sy0 = Math.sin(time * 6 + i * 0.37) * (0.08 + Math.abs(sx) * 0.32) - 0.35;
        x = sx0 + (b.to[j] - sx0) * k;
        y = sy0 + (b.to[j + 1] - sy0) * k;
        z = cz - 4 + (b.to[j + 2] - (cz - 4)) * k;
      }
      b.pos[j] = x;
      b.pos[j + 1] = y;
      b.pos[j + 2] = z;
    }
    p.geometry.attributes.position.needsUpdate = true;
    const fade = s.phase === "assemble" ? 1 - clamp01((el - DURATION.assemble[s.mode] * 0.5) / (DURATION.assemble[s.mode] * 0.5)) : 1;
    mat.current.opacity = fade;
  });

  return (
    <points ref={pts} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[init.pos, 3]} />
        <bufferAttribute attach="attributes-color" args={[init.col, 3]} />
      </bufferGeometry>
      <pointsMaterial ref={mat} size={0.035} vertexColors transparent depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

function Rig() {
  useFrame(({ clock, size, camera }) => {
    // portrait screens (phones): a wider lens so the stations stay in frame
    const cam = camera as THREE.PerspectiveCamera;
    const fov = size.width < size.height ? 82 : 55;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const { s, u } = progress();
    const z = s.phase === "journey" ? cameraZ(u, s.mode) : Z.start;
    // a slight sway, as if riding the signal
    const sway = s.phase === "journey" ? 0.08 : 0;
    camera.position.set(Math.sin(clock.elapsedTime * 3) * sway, Math.cos(clock.elapsedTime * 2.3) * sway, z);
    camera.lookAt(0, 0, z - 10);
  });
  return null;
}

function Stations() {
  return (
    <>
      <Screen />
      <Hdmi />
      <Ram />
      <Cpu />
      <Aes />
    </>
  );
}

export function Journey() {
  const active = useNav((s) => s.phase !== "idle");
  return (
    <div className="journey" data-active={active} aria-hidden>
      <Canvas frameloop={active ? "always" : "never"} dpr={[1, 1.6]} camera={{ fov: 55, position: [0, 0, Z.start], near: 0.05, far: 120 }} gl={{ antialias: true, alpha: true }}>
        <Stations />
        <Particles />
        <Rig />
        <EffectComposer>
          <Bloom intensity={1.2} luminanceThreshold={0.6} luminanceSmoothing={0.25} mipmapBlur />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
