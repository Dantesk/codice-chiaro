"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, ChromaticAberration, DepthOfField, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DURATION, nav, useNav, type Piece } from "@/lib/nav";
import { cameraPose, clamp01, ease, progress, Stations, Z, type Pose } from "./Scene";
import { Hyperspace, hyperCameraZ, OFFSET } from "./Hyperspace";

/*
 * The journey inside the computer, rendered only during a transition (see Scene.tsx for the hardware).
 * Depth: a real depth of field that focuses on the component the camera is reaching, fog, and dust streaming past the lens.
 */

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
  const buf = useRef({ ...init, n: 0, run: -1, targetRun: -1, cx: 0 });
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
      b.cx = camera.position.x;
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
    // while travelling only a thin stream of the page goes ahead of the camera, so the hardware stays visible
    // quick transition: the particles only exist while the page is swallowed
    const quick = s.mode === "short";
    p.geometry.setDrawRange(0, quick ? (s.phase === "break" ? b.n : 0) : s.phase === "journey" ? Math.floor(b.n * 0.3) : b.n);
    const el = performance.now() - s.since;
    const time = clock.elapsedTime;
    const cz = camera.position.z;
    for (let i = 0; i < b.n; i++) {
      const j = i * 3;
      const sx = b.seed[j];
      const sy = b.seed[j + 1];
      const sz = b.seed[j + 2];
      let x: number, y: number, z: number;
      if (s.phase === "break" && quick) {
        // swallowed by the black hole: a spiral that tightens and falls towards the center
        const k = ease(clamp01(el / DURATION.break.short - (sz + 0.5) * 0.25));
        const rx = b.from[j] - b.cx;
        const ry = b.from[j + 1];
        const ang = k * (3.2 + sx * 1.5);
        const shrink = 1 - k;
        x = OFFSET + (rx * Math.cos(ang) - ry * Math.sin(ang)) * shrink;
        y = (rx * Math.sin(ang) + ry * Math.cos(ang)) * shrink;
        z = b.from[j + 2] - k * 30;
      } else if (s.phase === "break") {
        // pieces are sucked into the center of the screen
        const k = ease(clamp01(el / DURATION.break[s.mode] - (sz + 0.5) * 0.3));
        x = b.from[j] * (1 - k) + sx * 0.6 * k;
        y = b.from[j + 1] * (1 - k) + sy * 0.4 * k;
        z = b.from[j + 2] + (Z.glass + 0.3 - b.from[j + 2]) * k;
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

/** The camera follows the shot list; the lens settings come with each shot (dolly zoom, roll). */
const pose: Pose = { pos: new THREE.Vector3(0, 0, Z.start), look: new THREE.Vector3(), fov: 55, roll: 0 };

function Rig() {
  useFrame(({ clock, size, camera }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const { s, u } = progress();
    if (s.mode === "short" && s.phase !== "idle") {
      // quick transition: falling into the black hole, far from the hardware stations
      pose.pos.set(OFFSET, 0, hyperCameraZ());
      pose.look.set(OFFSET, 0, pose.pos.z - 20);
      pose.fov = 62;
      pose.roll = 0;
    } else if (s.phase === "journey") cameraPose(u, s.mode, pose);
    else {
      pose.pos.set(0, 0, Z.start);
      pose.look.set(0, 0, 0);
      pose.fov = 55;
      pose.roll = 0;
    }
    // portrait screens (phones): a wider lens so the stations stay in frame
    const fov = size.width < size.height ? Math.min(95, pose.fov * 1.45) : pose.fov;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    // a gentle hand-held drift
    const drift = s.phase === "journey" && s.mode === "full" ? 0.035 : 0;
    cam.position.set(pose.pos.x + Math.sin(clock.elapsedTime * 1.3) * drift, pose.pos.y + Math.cos(clock.elapsedTime * 1.1) * drift, pose.pos.z);
    cam.lookAt(pose.look);
    cam.rotateZ(pose.roll);
  });
  return null;
}

/** Depth of field: the lens focuses on the next component, everything nearer or farther softens. */
function Effects() {
  const { size } = useThree();
  const dof = useRef<{ target: THREE.Vector3 | null; bokehScale: number } | null>(null);
  const focus = useRef(new THREE.Vector3(0, 0, -6));
  const small = size.width < 700;
  useFrame(({ camera }) => {
    const target = dof.current;
    if (!target) return;
    // the lens focuses on what the shot is looking at, pulling focus smoothly
    void camera;
    focus.current.lerp(pose.look, 0.12);
    target.target = focus.current;
    target.bokehScale = 3.2;
  });
  const offset = useMemo(() => new THREE.Vector2(0.0007, 0.0005), []);
  // phones skip the depth of field (the most expensive pass)
  if (small)
    return (
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.85} luminanceThreshold={0.72} luminanceSmoothing={0.25} mipmapBlur />
        <Vignette offset={0.28} darkness={0.7} />
      </EffectComposer>
    );
  return (
    <EffectComposer multisampling={0}>
      <DepthOfField ref={dof as never} focusRange={3} bokehScale={3.2} resolutionScale={0.5} />
      <Bloom intensity={0.85} luminanceThreshold={0.72} luminanceSmoothing={0.25} mipmapBlur />
      <ChromaticAberration offset={offset} radialModulation modulationOffset={0.35} />
      <Noise opacity={0.045} blendFunction={BlendFunction.SOFT_LIGHT} />
      <Vignette offset={0.28} darkness={0.7} />
    </EffectComposer>
  );
}

/** The hardware is only drawn during the full journey. */
function FullOnly({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = nav.get().mode === "full";
  });
  return <group ref={g}>{children}</group>;
}

export function Journey() {
  const active = useNav((s) => s.phase !== "idle");
  // render a few frames after load (hidden) to compile shaders and upload textures, then sleep until a navigation
  const [warmed, setWarmed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWarmed(true), 1500);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="journey" data-active={active} aria-hidden>
      <Canvas frameloop={active || !warmed ? "always" : "never"} dpr={[1, 1.25]} camera={{ fov: 55, position: [0, 0, Z.start], near: 0.05, far: 90 }} gl={{ antialias: false, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}>
        <FullOnly>
          <Stations />
        </FullOnly>
        <Hyperspace />
        <Particles />
        <Rig />
        <Effects />
      </Canvas>
    </div>
  );
}
