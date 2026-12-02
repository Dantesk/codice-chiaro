"use client";

import { Html } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BOARD, decor, HUB, layoutChips, pathLength, pointAt, rng, type ChipLayout, type V2 } from "@/lib/board";
import type { Lang, PostMeta } from "@/lib/content";
import { t } from "@/lib/i18n";
import { DURATION, nav, useNav } from "@/lib/nav";

/* The site is a circuit board: posts are chips, navigation is current flowing along copper traces. */

const COPPER = "#b8873a";
const PCB = "#0a0e1d";
const ACCENT = new THREE.Color("#22d3ee");
const VIOLET = new THREE.Color("#8b7bff");
const TRACK_COLOR = { news: VIOLET, coding: ACCENT };

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/* ---------- Textures generated once (no image downloads) ---------- */

function pcbTexture() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 1280;
  const g = c.getContext("2d")!;
  g.fillStyle = PCB;
  g.fillRect(0, 0, c.width, c.height);
  // fine dot grid, like a solder mask
  g.fillStyle = "rgba(120,140,255,0.07)";
  for (let x = 0; x < c.width; x += 16) for (let y = 0; y < c.height; y += 16) g.fillRect(x, y, 2, 2);
  // board outline and silkscreen
  g.strokeStyle = "rgba(200,210,255,0.18)";
  g.lineWidth = 3;
  g.strokeRect(24, 24, c.width - 48, c.height - 48);
  g.fillStyle = "rgba(220,225,255,0.22)";
  g.font = "600 30px monospace";
  g.fillText("CODICE CHIARO  ·  MAINBOARD REV 2026", 60, c.height - 60);
  g.font = "22px monospace";
  g.fillText("J1  ·  U1 CPU  ·  BUS-A  ·  BUS-B", c.width - 520, 80);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function dieTexture(seed: number, color: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#05070f";
  g.fillRect(0, 0, 256, 256);
  const r = rng(seed);
  g.strokeStyle = color;
  g.lineWidth = 1.5;
  for (let i = 0; i < 70; i++) {
    let x = Math.floor(r() * 16) * 16;
    let y = Math.floor(r() * 16) * 16;
    g.globalAlpha = 0.35 + r() * 0.65;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      if (r() < 0.5) x += (r() < 0.5 ? -1 : 1) * 16 * (1 + Math.floor(r() * 3));
      else y += (r() < 0.5 ? -1 : 1) * 16 * (1 + Math.floor(r() * 3));
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = color;
  for (let i = 0; i < 40; i++) g.fillRect(Math.floor(r() * 32) * 8, Math.floor(r() * 32) * 8, 4, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- Copper: traces, vias, parts (instanced) ---------- */

function Segments({ paths, width, color, y = 0.012, emissive = 0.05 }: { paths: V2[][]; width: number; color: string; y?: number; emissive?: number }) {
  const segs = useMemo(() => paths.flatMap((p) => p.slice(1).map((b, i) => [p[i], b] as const)), [paths]);
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => {
    {
      const m = ref.current;
      if (!m) return;
      segs.forEach(([a, b], i) => {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        dummy.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2);
        dummy.rotation.set(0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0);
        dummy.scale.set(len + width, 1, width);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  }, [segs, dummy, width, y]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, segs.length]}>
      <boxGeometry args={[1, 0.02, 1]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissive} metalness={0.85} roughness={0.35} />
    </instancedMesh>
  );
}

function Instances({ items, geometry, color, metal = 0.2 }: { items: { x: number; z: number; y?: number; sx?: number; sz?: number; sy?: number; rot?: number }[]; geometry: THREE.BufferGeometry; color: string; metal?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    {
      const m = ref.current;
      if (!m) return;
      const d = new THREE.Object3D();
      items.forEach((it, i) => {
        d.position.set(it.x, it.y ?? 0, it.z);
        d.rotation.set(0, it.rot ?? 0, 0);
        d.scale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
        d.updateMatrix();
        m.setMatrixAt(i, d.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]}>
      <meshStandardMaterial color={color} metalness={metal} roughness={0.5} />
    </instancedMesh>
  );
}

/* ---------- Current: bright pulses running on the traces ---------- */

function Pulses({ chips, decorTraces }: { chips: ChipLayout[]; decorTraces: V2[][] }) {
  const lanes = useMemo(() => {
    const r = rng(42);
    const chipLanes = chips.flatMap((c) =>
      [0, 1, 2].map((k) => ({ path: c.path, len: pathLength(c.path), offset: k / 3, speed: 5, slug: c.slug, color: TRACK_COLOR[c.track] })),
    );
    const decorLanes = decorTraces
      .filter(() => r() < 0.35)
      .map((p) => ({ path: p, len: pathLength(p), offset: r(), speed: 1.5 + r() * 2, slug: null as string | null, color: ACCENT }));
    return [...chipLanes, ...decorLanes];
  }, [chips, decorTraces]);
  const ref = useRef<THREE.InstancedMesh>(null);
  const d = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const s = nav.get();
    const hot = s.hover ?? s.target ?? s.current;
    const time = clock.elapsedTime;
    lanes.forEach((l, i) => {
      const boost = l.slug && l.slug === hot ? 2.6 : 1;
      const dist = ((time * l.speed * boost) / l.len + l.offset) % 1;
      const p = pointAt(l.path, dist * l.len);
      d.position.set(p.x, 0.05, p.z);
      d.rotation.set(0, -Math.atan2(p.dz, p.dx), 0);
      const big = l.slug ? 1 : 0.6;
      d.scale.set(0.9 * big, 1, 0.16 * big);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      col.copy(l.color).multiplyScalar(l.slug === hot ? 9 : l.slug ? 4 : 2.2);
      m.setColorAt(i, col);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, lanes.length]}>
      <boxGeometry args={[1, 0.04, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/* ---------- Chips ---------- */

function Pins({ size, color = "#c9a24a" }: { size: number; color?: string }) {
  const items = useMemo(() => {
    const n = Math.max(6, Math.round(size * 3));
    const out: { x: number; z: number; y: number; sx: number; sz: number; sy: number }[] = [];
    for (let i = 0; i < n; i++) {
      const o = -size / 2 + ((i + 0.5) * size) / n;
      out.push({ x: o, z: size / 2 + 0.18, y: 0.03, sx: 0.12, sz: 0.36, sy: 1 });
      out.push({ x: o, z: -size / 2 - 0.18, y: 0.03, sx: 0.12, sz: 0.36, sy: 1 });
      out.push({ x: size / 2 + 0.18, z: o, y: 0.03, sx: 0.36, sz: 0.12, sy: 1 });
      out.push({ x: -size / 2 - 0.18, z: o, y: 0.03, sx: 0.36, sz: 0.12, sy: 1 });
    }
    return out;
  }, [size]);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 0.05, 1), []);
  return <Instances items={items} geometry={geo} color={color} metal={0.9} />;
}

function Chip({ chip, meta, lang }: { chip: ChipLayout; meta: PostMeta; lang: Lang }) {
  const lid = useRef<THREE.Group>(null);
  const body = useRef<THREE.MeshStandardMaterial>(null);
  const die = useMemo(() => dieTexture(chip.slug.length * 97 + chip.x, chip.track === "coding" ? "#22d3ee" : "#8b7bff"), [chip]);
  const dieMat = useRef<THREE.MeshBasicMaterial>(null);
  const phase = useNav((s) => s.phase);
  const isCurrent = useNav((s) => s.current === chip.slug);
  const showLabel = useNav((s) => s.current === null && (s.phase === "idle" || s.phase === "dissolve"));
  const color = TRACK_COLOR[chip.track];

  useFrame((_, dt) => {
    const s = nav.get();
    // the chip is "open" when it is the page on screen, or the destination that is opening
    const open = (s.current === chip.slug && s.phase !== "travel") || (s.target === chip.slug && s.phase === "open");
    const hover = s.hover === chip.slug && s.current === null;
    const k = 1 - Math.exp(-dt * 6);
    if (lid.current) {
      const y = open ? 1.5 : hover ? 0.28 : 0;
      lid.current.position.y += (y - lid.current.position.y) * k;
      lid.current.rotation.x += ((open ? -0.35 : 0) - lid.current.rotation.x) * k;
    }
    if (body.current) body.current.emissiveIntensity += ((hover ? 0.6 : 0.12) - body.current.emissiveIntensity) * k;
    if (dieMat.current) dieMat.current.opacity += ((open ? 1 : 0.15) - dieMat.current.opacity) * k;
  });

  const go = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    window.dispatchEvent(new CustomEvent("cc:navigate", { detail: { slug: chip.slug } }));
  };

  return (
    <group position={[chip.x, 0, chip.z]}>
      {/* package base and glowing die (visible when the lid opens) */}
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[chip.size, 0.24, chip.size]} />
        <meshStandardMaterial ref={body} color="#141828" emissive={color} emissiveIntensity={0.12} metalness={0.4} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.245, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[chip.size * 0.82, chip.size * 0.82]} />
        <meshBasicMaterial ref={dieMat} map={die} transparent opacity={0.15} toneMapped={false} color={new THREE.Color(1.8, 1.8, 1.8)} />
      </mesh>
      <Pins size={chip.size} />
      {/* lid: lifts on hover, opens when the post is on screen */}
      <group ref={lid}>
        <mesh
          position={[0, 0.34, 0]}
          onPointerOver={(e) => {
            e.stopPropagation();
            if (nav.get().current === null) nav.set({ hover: chip.slug });
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            if (nav.get().hover === chip.slug) nav.set({ hover: null });
            document.body.style.cursor = "";
          }}
          onClick={go}
        >
          <boxGeometry args={[chip.size * 0.96, 0.18, chip.size * 0.96]} />
          <meshStandardMaterial color="#1b2033" metalness={0.3} roughness={0.6} />
        </mesh>
        <mesh position={[-chip.size * 0.36, 0.435, -chip.size * 0.36]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.12, 20]} />
          <meshBasicMaterial color={color.clone().multiplyScalar(3)} toneMapped={false} />
        </mesh>
        <Html position={[0, 0.5, chip.size * 0.1]} center distanceFactor={34} zIndexRange={[20, 0]} style={{ pointerEvents: "none", opacity: showLabel && phase !== "travel" ? 1 : 0, transition: "opacity .3s" }}>
          <div className="chip-label" data-track={chip.track}>
            <span>{meta.date}</span>
            <b>{meta[lang].title}</b>
          </div>
        </Html>
      </group>
      {isCurrent && phase === "idle" && <pointLight position={[0, 2, 0]} intensity={18} distance={8} color={color} />}
    </group>
  );
}

function Hub() {
  const die = useMemo(() => dieTexture(3, "#22d3ee"), []);
  const fins = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: -HUB.size * 0.36 + (i * HUB.size * 0.72) / 8, z: 0, y: 0.75, sx: 0.12, sz: HUB.size * 0.7, sy: 1 })), []);
  const finGeo = useMemo(() => new THREE.BoxGeometry(1, 0.7, 1), []);
  return (
    <group position={[HUB.x, 0, HUB.z]}>
      <mesh position={[0, 0.15, 0]}>
        <boxGeometry args={[HUB.size, 0.3, HUB.size]} />
        <meshStandardMaterial color="#121626" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.31, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HUB.size * 0.9, HUB.size * 0.9]} />
        <meshBasicMaterial map={die} toneMapped={false} color={new THREE.Color(1.4, 1.4, 1.4)} />
      </mesh>
      <Pins size={HUB.size} />
      <Instances items={fins} geometry={finGeo} color="#2a3048" metal={0.8} />
    </group>
  );
}

/* ---------- Data particles: the page becomes current ---------- */

const MAX_PARTICLES = 2600;

function DataStream({ travelPath }: { travelPath: React.RefObject<V2[] | null> }) {
  const { camera, size } = useThree();
  const points = useRef<THREE.Points>(null);
  const init = useMemo(() => {
    const r = rng(11);
    return {
      pos: new Float32Array(MAX_PARTICLES * 3),
      start: new Float32Array(MAX_PARTICLES * 3),
      jitter: Float32Array.from({ length: MAX_PARTICLES * 3 }, () => r() - 0.5),
      lag: Float32Array.from({ length: MAX_PARTICLES }, () => r()),
      count: 0,
      key: 0,
    };
  }, []);
  // mutable per-frame buffers: a ref, not render state
  const dataRef = useRef(init);
  const mat = useRef<THREE.PointsMaterial>(null);

  useFrame(() => {
    const data = dataRef.current;
    const s = nav.get();
    const pts = points.current;
    if (!pts || !mat.current) return;
    const now = performance.now();
    // a new burst: project the text samples from the screen into the 3D world, in front of the camera
    if (s.burst && data.key !== s.run) {
      data.key = s.run;
      data.count = Math.min(MAX_PARTICLES, s.burst.length);
      const v = new THREE.Vector3();
      for (let i = 0; i < data.count; i++) {
        const b = s.burst[i];
        v.set((b.x / size.width) * 2 - 1, -(b.y / size.height) * 2 + 1, 0.5).unproject(camera);
        v.sub(camera.position).normalize().multiplyScalar(4).add(camera.position);
        data.start.set([v.x, v.y, v.z], i * 3);
      }
      pts.geometry.setDrawRange(0, data.count);
    }
    if (s.phase === "idle" || !data.count) {
      mat.current.opacity += (0 - mat.current.opacity) * 0.15;
      return;
    }
    const el = now - s.since;
    const path = travelPath.current;
    const L = path ? pathLength(path) : 0;
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    for (let i = 0; i < data.count; i++) {
      const j = i * 3;
      let x: number, y: number, z: number;
      if (s.phase === "dissolve") {
        // letters break into bits and get pulled towards a point ahead of the camera
        const u = easeInOut(clamp01(el / DURATION.dissolve - data.lag[i] * 0.35));
        const tx = camera.position.x + fwd.x * 6;
        const ty = camera.position.y + fwd.y * 6 - 1;
        const tz = camera.position.z + fwd.z * 6;
        x = data.start[j] + (tx - data.start[j]) * u + data.jitter[j] * (1 - u) * 0.3;
        y = data.start[j + 1] + (ty - data.start[j + 1]) * u + data.jitter[j + 1] * (1 - u) * 0.3;
        z = data.start[j + 2] + (tz - data.start[j + 2]) * u + data.jitter[j + 2] * (1 - u) * 0.3;
      } else if (path && L) {
        // the data runs along the copper, just ahead of the camera
        const u = s.phase === "travel" ? easeInOut(clamp01(el / DURATION.travel)) : 1;
        const want = u * L + 1.8 + data.lag[i] * 4 * (s.phase === "open" ? 1 - clamp01(el / DURATION.open) : 1);
        const d = Math.min(L, want);
        // bits that reach the end of the trace do not pile up: they rise and scatter into the chip
        const over = Math.max(0, want - L);
        const p = pointAt(path, d);
        const spread = (0.12 + data.lag[i] * 0.18) * (1 + over * 1.5);
        x = p.x + data.jitter[j] * spread - p.dz * data.jitter[j + 2] * 0.3 + p.dx * over * 0.8;
        y = 0.18 + Math.abs(data.jitter[j + 1]) * spread * 2 + over * 0.9;
        z = p.z + data.jitter[j + 2] * spread + p.dx * data.jitter[j] * 0.3 + p.dz * over * 0.8;
        if (s.phase === "open") y += clamp01(el / DURATION.open) * 2.5 * data.lag[i];
      } else {
        x = data.start[j];
        y = data.start[j + 1];
        z = data.start[j + 2];
      }
      data.pos[j] = x;
      data.pos[j + 1] = y;
      data.pos[j + 2] = z;
    }
    pts.geometry.attributes.position.needsUpdate = true;
    const target = s.phase === "open" ? 1 - clamp01(el / DURATION.open) : 1;
    mat.current.opacity += (target - mat.current.opacity) * 0.3;
  });

  return (
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[init.pos, 3]} />
      </bufferGeometry>
      <pointsMaterial ref={mat} size={0.045} color={new THREE.Color(1.1, 2.2, 2.6)} transparent opacity={0} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

/* ---------- Camera: board view, post view, riding the trace ---------- */

// the board sits right of the index panel
const HOME = { pos: new THREE.Vector3(-11, 46, 36), look: new THREE.Vector3(-11, 0, 2) };

function postView(c: ChipLayout) {
  // the article sits on the left: the open chip is framed on the right
  return { pos: new THREE.Vector3(c.x - 6.5, 9, c.z + 9.5), look: new THREE.Vector3(c.x - 4.2, 0.6, c.z) };
}

function CameraRig({ chips, travelPath }: { chips: ChipLayout[]; travelPath: React.RefObject<V2[] | null> }) {
  const { camera, pointer } = useThree();
  const look = useRef(HOME.look.clone());
  const startPose = useRef<{ pos: THREE.Vector3; look: THREE.Vector3; key: number } | null>(null);
  useFrame(({ clock }, dt) => {
    const s = nav.get();
    const now = performance.now();
    const el = now - s.since;
    const chip = (slug: string | null) => chips.find((c) => c.slug === slug) ?? null;
    if (s.phase === "travel" && travelPath.current) {
      if (!startPose.current || startPose.current.key !== s.run) startPose.current = { pos: camera.position.clone(), look: look.current.clone(), key: s.run };
      const path = travelPath.current;
      const L = pathLength(path);
      const u = easeInOut(clamp01(el / DURATION.travel));
      const p = pointAt(path, u * L);
      const ahead = pointAt(path, Math.min(L, u * L + 2.2));
      // over the CPU the current climbs above the heat sink
      const overHub = clamp01(1 - (Math.max(Math.abs(p.x - HUB.x), Math.abs(p.z - HUB.z)) - HUB.size / 2) / 3);
      const ride = new THREE.Vector3(p.x - p.dx * 1.6, 1.2 + overHub * 2.2, p.z - p.dz * 1.6);
      const rideLook = new THREE.Vector3(ahead.x, 0.15 + overHub * 0.8, ahead.z);
      // blend in from where the camera was, so the dive starts smoothly
      const blend = clamp01(el / (DURATION.travel * 0.28));
      camera.position.lerpVectors(startPose.current.pos, ride, easeInOut(blend));
      look.current.lerpVectors(startPose.current.look, rideLook, easeInOut(blend));
      camera.lookAt(look.current);
      return;
    }
    const c = chip(s.phase === "open" ? s.target : s.current);
    const view = c ? postView(c) : HOME;
    const k = 1 - Math.exp(-dt * (s.phase === "open" ? 3.2 : 2));
    const orbit = c ? Math.sin(clock.elapsedTime * 0.15) * 1.2 : 0;
    const par = c ? 0.6 : 1.4;
    const target = view.pos.clone().add(new THREE.Vector3(pointer.x * par + orbit, pointer.y * par * 0.5, 0));
    camera.position.lerp(target, k);
    look.current.lerp(view.look, k);
    camera.lookAt(look.current);
  });
  return null;
}

/** Route of the current: from the chip on screen back to the CPU, through it, out to the destination chip. */
function travelRoute(chips: ChipLayout[], from: string | null, to: string | null): V2[] {
  const a = chips.find((c) => c.slug === from);
  const b = chips.find((c) => c.slug === to);
  const out: V2[] = [];
  // the ride stops at the chip pins: the "open" phase then lifts the camera over the opened chip
  if (a) out.push(...[...a.path].reverse());
  else out.push([HUB.x, HUB.z + 6]);
  out.push([HUB.x, HUB.z]);
  if (b) out.push(...b.path);
  else out.push([HUB.x - 4, HUB.z + 8]);
  return out;
}

/* ---------- Scene ---------- */

function Scene({ metas, lang }: { metas: PostMeta[]; lang: Lang }) {
  const onBoard = useNav((s) => s.current === null && s.phase === "idle");
  const chips = useMemo(() => layoutChips(metas), [metas]);
  const deco = useMemo(() => decor(chips), [chips]);
  const pcb = useMemo(() => pcbTexture(), []);
  const travelPath = useRef<V2[] | null>(null);
  const key = useRef(0);
  useFrame(() => {
    const s = nav.get();
    if (s.phase !== "idle" && key.current !== s.run) {
      key.current = s.run;
      travelPath.current = travelRoute(chips, s.from, s.target);
    }
  });
  const via = useMemo(() => new THREE.CylinderGeometry(0.16, 0.16, 0.03, 14), []);
  const partGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const parts = useMemo(
    () => ({
      res: deco.parts.filter((p) => p.kind === "res").map((p) => ({ x: p.x, z: p.z, y: 0.09, sx: p.w, sz: p.d, sy: 0.18, rot: p.rot })),
      cap: deco.parts.filter((p) => p.kind === "cap").map((p) => ({ x: p.x, z: p.z, y: 0.1, sx: p.w, sz: p.d, sy: 0.2, rot: p.rot })),
      ic: deco.parts.filter((p) => p.kind === "ic").map((p) => ({ x: p.x, z: p.z, y: 0.12, sx: p.w, sz: p.d, sy: 0.24, rot: p.rot })),
    }),
    [deco],
  );
  const metaBySlug = useMemo(() => new Map(metas.map((m) => [m.slug, m])), [metas]);
  const tr = t(lang);

  return (
    <>
      <color attach="background" args={["#05060d"]} />
      <fog attach="fog" args={["#05060d", 30, 75]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[10, 25, 12]} intensity={1.6} />
      <pointLight position={[0, 6, 0]} intensity={40} distance={18} color="#22d3ee" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} onPointerMove={() => nav.get().hover && nav.set({ hover: null })}>
        <planeGeometry args={[BOARD.w, BOARD.h]} />
        <meshStandardMaterial map={pcb} metalness={0.2} roughness={0.85} />
      </mesh>

      <Segments paths={chips.map((c) => c.path)} width={0.2} color={COPPER} emissive={0.08} />
      <Segments paths={deco.traces} width={0.12} color={COPPER} emissive={0.03} />
      <Instances items={deco.vias.map(([x, z]) => ({ x, z, y: 0.015 }))} geometry={via} color="#d4a94f" metal={0.9} />
      <Instances items={parts.res} geometry={partGeo} color="#1a1a1f" />
      <Instances items={parts.cap} geometry={partGeo} color="#8a6d45" />
      <Instances items={parts.ic} geometry={partGeo} color="#15171f" />

      <Hub />
      {chips.map((c) => (
        <Chip key={c.slug} chip={c} meta={metaBySlug.get(c.slug)!} lang={lang} />
      ))}
      <Pulses chips={chips} decorTraces={deco.traces} />
      <DataStream travelPath={travelPath} />
      <CameraRig chips={chips} travelPath={travelPath} />

      {/* zone labels on the silkscreen */}
      <Html position={[-16, 0.05, -15]} center distanceFactor={40} zIndexRange={[10, 0]} style={{ pointerEvents: "none", opacity: onBoard ? 1 : 0, transition: "opacity .3s" }}>
        <div className="zone-label" data-track="news">
          {tr.tracks.news}
        </div>
      </Html>
      <Html position={[16, 0.05, -15]} center distanceFactor={40} zIndexRange={[10, 0]} style={{ pointerEvents: "none", opacity: onBoard ? 1 : 0, transition: "opacity .3s" }}>
        <div className="zone-label" data-track="coding">
          {tr.tracks.coding}
        </div>
      </Html>

      <EffectComposer>
        <Bloom intensity={1.1} luminanceThreshold={0.75} luminanceSmoothing={0.2} mipmapBlur />
        <Vignette offset={0.25} darkness={0.75} />
      </EffectComposer>
    </>
  );
}

export function World({ metas, lang }: { metas: PostMeta[]; lang: Lang }) {
  return (
    <div className="world" aria-hidden>
      <Canvas dpr={[1, 1.75]} camera={{ fov: 40, position: HOME.pos.toArray(), near: 0.1, far: 200 }} gl={{ antialias: true, powerPreference: "high-performance" }}>
        <Scene metas={metas} lang={lang} />
      </Canvas>
    </div>
  );
}
