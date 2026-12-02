"use client";

import { Environment, Html, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { SceneFigure } from "@/lib/content";
import { ShapeMesh, SHAPES, type Shape3D } from "./shapes";

/*
 * Interactive 3D scene of an article figure: objects laid out automatically, links between them,
 * and a script of steps (flow, attack, compromise, block, shield, leak…) played one at a time.
 * The state of past steps persists (a compromised object stays red, a shield stays up).
 */

const CYAN = "#22d3ee";
const VIOLET = "#8b7bff";
const DANGER = "#ff5c7a";
const SAFE = "#34d399";
const NEUTRAL = "#aeb7cc";

const roleColor = (role?: string) => (role === "danger" ? DANGER : role === "safe" ? SAFE : role === "accent" ? CYAN : role === "primary" ? VIOLET : NEUTRAL);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Object positions. The layout adapts to the frame: a long row wraps on two lines (keeping the flow order),
 * and in a narrow frame (phones) rows become a two-column grid.
 */
function positions(fig: SceneFigure, narrow = false): THREE.Vector3[] {
  const n = fig.objects.length;
  const layout = narrow && (fig.layout === "row" || fig.layout === "column") && n >= 3 ? "grid2" : fig.layout === "row" && n >= 5 ? "row2" : fig.layout;
  const ring = (i: number, k: number, r: number) => {
    const a = ((i + 0.5) / k) * Math.PI * 2;
    return new THREE.Vector3(Math.sin(a) * r * 1.15, Math.cos(a) * r * 0.55, -Math.cos(a) * r * 0.45);
  };
  return fig.objects.map((_, i) => {
    switch (layout) {
      case "row2": {
        // two lines, left to right then left to right again
        const perRow = Math.ceil(n / 2);
        const row = Math.floor(i / perRow);
        const col = i % perRow;
        const cols = row === 0 ? perRow : n - perRow;
        return new THREE.Vector3((col - (cols - 1) / 2) * 2.5 + (row ? 0.6 : -0.6), row ? -1.15 : 1.15, row ? -0.4 : 0.4);
      }
      case "grid2":
        return new THREE.Vector3((i % 2 ? 1 : -1) * 1.35, (Math.ceil(n / 2) - 1) * 0.95 - Math.floor(i / 2) * 1.9, 0);
      case "column":
        return new THREE.Vector3(0, ((n - 1) / 2 - i) * 1.8, 0);
      case "ring":
        return ring(i, n, 2.8);
      case "hub":
        return i === 0 ? new THREE.Vector3() : ring(i - 1, n - 1, 3);
      case "grid": {
        const cols = Math.ceil(Math.sqrt(n));
        const rows = Math.ceil(n / cols);
        return new THREE.Vector3(((i % cols) - (cols - 1) / 2) * 2.5, ((rows - 1) / 2 - Math.floor(i / cols)) * 2, 0);
      }
      default:
        // zig-zag in depth and height: the labels do not overlap and the scene reads in 3D
        return new THREE.Vector3((i - (n - 1) / 2) * 1.9, n >= 4 ? (i % 2 ? -0.55 : 0.55) : 0, n >= 4 ? (i % 2 ? -0.9 : 0.6) : 0);
    }
  });
}

function curveBetween(a: THREE.Vector3, b: THREE.Vector3) {
  const dir = b.clone().sub(a).normalize();
  const p0 = a.clone().add(dir.clone().multiplyScalar(0.7));
  const p1 = b.clone().sub(dir.clone().multiplyScalar(0.7));
  const mid = p0.clone().add(p1).multiplyScalar(0.5);
  mid.y += 0.35 + a.distanceTo(b) * 0.06;
  return new THREE.QuadraticBezierCurve3(p0, mid, p1);
}

function Tube({ curve, color, radius = 0.025, opacity = 1, progress = 1 }: { curve: THREE.Curve<THREE.Vector3>; color: string; radius?: number; opacity?: number; progress?: number }) {
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 48, radius, 8, false), [curve, radius]);
  const n = geo.index ? geo.index.count : 0;
  geo.setDrawRange(0, Math.floor((n / 6) * clamp01(progress)) * 6);
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} />
    </mesh>
  );
}

/** Moving things on a link: data packets, an attack, leaked records. */
function Traffic({ curve, kind, startedAt }: { curve: THREE.Curve<THREE.Vector3>; kind: "flow" | "attack" | "leak" | "block"; startedAt: React.RefObject<number> }) {
  const group = useRef<THREE.Group>(null);
  const N = kind === "attack" ? 1 : 5;
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const el = clock.elapsedTime - startedAt.current;
    g.children.forEach((c, i) => {
      let u = kind === "attack" || kind === "block" ? clamp01(el / 1.1) : ((el * 0.55 + i / N) % 1);
      if (kind === "block") u = Math.min(u, 0.62);
      c.position.copy(curve.getPoint(u));
      c.visible = kind === "attack" || kind === "block" ? el < 1.4 : true;
    });
  });
  const color = kind === "flow" ? CYAN : kind === "leak" ? "#fbbf24" : DANGER;
  return (
    <group ref={group}>
      {Array.from({ length: N }, (_, i) => (
        <mesh key={i}>
          {kind === "leak" ? <boxGeometry args={[0.16, 0.2, 0.03]} /> : <sphereGeometry args={[kind === "flow" ? 0.07 : 0.12, 16, 16]} />}
          <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(1.6)} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Barrier({ curve }: { curve: THREE.Curve<THREE.Vector3> }) {
  const pos = curve.getPoint(0.68);
  const look = curve.getPoint(0.75);
  const q = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.copy(pos);
    o.lookAt(look);
    return o.quaternion.clone();
  }, [pos, look]);
  return (
    <group position={pos} quaternion={q}>
      <mesh>
        <circleGeometry args={[0.55, 6]} />
        <meshBasicMaterial color={SAFE} transparent opacity={0.28} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[0.5, 0.56, 6]} />
        <meshBasicMaterial color={SAFE} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Obj({ fig, i, pos, state }: { fig: SceneFigure; i: number; pos: THREE.Vector3; state: { visible: boolean; compromised: boolean; shield: boolean; highlight: boolean } }) {
  const o = fig.objects[i];
  const g = useRef<THREE.Group>(null);
  const shape = (SHAPES as readonly string[]).includes(o.shape) ? (o.shape as Shape3D) : "cube";
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!g.current) return;
    const target = state.visible ? (state.highlight ? 1.15 : 1) : 0.001;
    const sc = g.current.scale.x + (target - g.current.scale.x) * 0.12;
    g.current.scale.setScalar(sc);
    g.current.position.set(pos.x + (state.compromised ? Math.sin(t * 30) * 0.01 : 0), pos.y + Math.sin(t * 1.2 + i) * 0.05, pos.z);
  });
  const color = state.compromised ? DANGER : roleColor(o.role);
  return (
    <group ref={g} position={pos}>
      <ShapeMesh shape={shape} color={color} glow={state.highlight ? 1 : 0.3} accent={state.compromised ? DANGER : CYAN} t={0} />
      {state.shield && (
        <mesh>
          <icosahedronGeometry args={[0.95, 2]} />
          <meshBasicMaterial color={SAFE} wireframe transparent opacity={0.45} toneMapped={false} />
        </mesh>
      )}
      {state.visible && (
        <Html position={[0, 0.95, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <div className={`fig-label ${state.compromised ? "danger" : state.shield ? "safe" : state.highlight ? "hot" : ""}`}>
            <b>{o.label}</b>
            {o.detail && <span>{o.detail}</span>}
          </div>
        </Html>
      )}
    </group>
  );
}

function World({ fig, step, narrow }: { fig: SceneFigure; step: number; narrow: boolean }) {
  const pos = useMemo(() => positions(fig, narrow), [fig, narrow]);
  const idx = useMemo(() => new Map(fig.objects.map((o, i) => [o.id, i])), [fig]);
  const pair = (target: string) => {
    const [a, b] = target.split(">").map((x) => x.trim());
    return idx.has(a) && idx.has(b) ? ([idx.get(a)!, idx.get(b)!] as const) : null;
  };
  // one curve per ordered pair of objects, computed once
  const curves = useMemo(() => {
    const m = new Map<string, THREE.Curve<THREE.Vector3>>();
    pos.forEach((a, i) => pos.forEach((b, j) => i !== j && m.set(`${i}>${j}`, curveBetween(a, b))));
    return m;
  }, [pos]);
  const curveFor = (a: number, b: number) => curves.get(`${a}>${b}`)!;
  const done = fig.steps.slice(0, step); // events that already happened
  const now = step > 0 ? fig.steps[step - 1] : null;
  const startedAt = useRef(0);
  const lastStep = useRef(-1);
  useFrame(({ clock }) => {
    if (lastStep.current !== step) {
      lastStep.current = step;
      startedAt.current = clock.elapsedTime;
    }
  });
  const states = fig.objects.map((o) => {
    const appearsLater = fig.steps.some((s, k) => s.action === "appear" && s.target === o.id && k >= step);
    return {
      visible: !appearsLater,
      compromised: done.some((s) => s.action === "compromise" && s.target === o.id),
      shield: done.some((s) => s.action === "shield" && s.target === o.id),
      highlight: now?.target === o.id && (now.action === "highlight" || now.action === "appear"),
    };
  });

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 6, 5]} intensity={1.6} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={1.5} color="#e8ecff" position={[-5, 4, 3]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#bfeefa" position={[5, -3, -3]} scale={[6, 2, 1]} />
      </Environment>
      <gridHelper args={[20, 40, "#6d5dfc", "#6d5dfc"]} position={[0, -1.6, 0]} material-transparent material-opacity={0.12} />
      {fig.links.map((l, i) => {
        const a = idx.get(l.from);
        const b = idx.get(l.to);
        if (a === undefined || b === undefined || !states[a].visible || !states[b].visible) return null;
        return <Tube key={i} curve={curveFor(a, b)} color={l.kind === "attack" ? DANGER : l.kind === "dependency" ? NEUTRAL : VIOLET} radius={0.018} opacity={0.5} />;
      })}
      {/* persistent effects of past events */}
      {done.map((s, k) => {
        const pr = pair(s.target);
        if (!pr) return null;
        const c = curveFor(...pr);
        const current = k === step - 1;
        if (s.action === "flow" || s.action === "leak")
          return (
            <group key={k}>
              <Tube curve={c} color={s.action === "leak" ? "#fbbf24" : CYAN} radius={0.03} opacity={current ? 0.7 : 0.35} />
              {current && <Traffic curve={c} kind={s.action} startedAt={startedAt} />}
            </group>
          );
        if (s.action === "attack")
          return (
            <group key={k}>
              <Tube curve={c} color={DANGER} radius={0.035} opacity={current ? 0.8 : 0.4} />
              {current && <Traffic curve={c} kind="attack" startedAt={startedAt} />}
            </group>
          );
        if (s.action === "block")
          return (
            <group key={k}>
              <Tube curve={c} color={DANGER} radius={0.03} opacity={0.35} progress={0.62} />
              <Barrier curve={c} />
              {current && <Traffic curve={c} kind="block" startedAt={startedAt} />}
            </group>
          );
        return null;
      })}
      {fig.objects.map((_, i) => (
        <Obj key={i} fig={fig} i={i} pos={pos[i]} state={states[i]} />
      ))}
    </>
  );
}

/**
 * Frames the whole scene: the bounding sphere of every object and its label must fit both the vertical and the
 * horizontal field of view of the current canvas size. Recomputed when the canvas is resized.
 */
function Fit({ fig, narrow }: { fig: SceneFigure; narrow: boolean }) {
  const sphere = useMemo(() => {
    const pts = positions(fig, narrow).flatMap((p) => [p.clone().add(new THREE.Vector3(0, 1.35, 0)), p.clone().add(new THREE.Vector3(0, -0.7, 0)), p.clone().add(new THREE.Vector3(0.9, 0, 0)), p.clone().add(new THREE.Vector3(-0.9, 0, 0))]);
    return new THREE.Sphere().setFromPoints(pts);
  }, [fig, narrow]);
  const done = useRef("");
  useFrame(({ camera, size, controls }) => {
    const key = `${size.width}x${size.height}x${narrow}`;
    if (done.current === key) return;
    done.current = key;
    const cam = camera as THREE.PerspectiveCamera;
    const vfov = THREE.MathUtils.degToRad(cam.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * (size.width / size.height));
    const dist = (sphere.radius / Math.sin(Math.min(vfov, hfov) / 2)) * 1.04;
    const dir = new THREE.Vector3(0, 0.34, 1).normalize();
    cam.position.copy(sphere.center).addScaledVector(dir, dist);
    cam.near = Math.max(0.1, dist - sphere.radius * 3);
    cam.far = dist + sphere.radius * 4;
    cam.updateProjectionMatrix();
    const c = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    if (c) {
      c.target.copy(sphere.center);
      c.update();
    } else cam.lookAt(sphere.center);
  });
  return null;
}

/** A slow sway of the whole scene, so it reads as 3D without ever leaving the frame. */
function Sway({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 0.22) * 0.16;
  });
  return <group ref={g}>{children}</group>;
}

export function SceneView({ fig, step }: { fig: SceneFigure; step: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 520));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="scene" data-narrow={narrow}>
      <Canvas dpr={[1, 1.75]} camera={{ fov: 36, position: [0, 3, 10] }} gl={{ antialias: true, alpha: true }}>
        <Sway>
          <World fig={fig} step={step} narrow={narrow} />
        </Sway>
        <Fit fig={fig} narrow={narrow} />
        <OrbitControls makeDefault enableZoom={false} enablePan={false} minPolarAngle={Math.PI / 4} maxPolarAngle={Math.PI / 1.9} minAzimuthAngle={-0.7} maxAzimuthAngle={0.7} />
      </Canvas>
    </div>
  );
}
