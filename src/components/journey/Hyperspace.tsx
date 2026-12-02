"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { DURATION, nav } from "@/lib/nav";

/*
 * The quick transition (every navigation after the first full journey):
 * the page is swallowed by a black hole while the stars at the edges stretch into hyperspace streaks;
 * then the streaks slow down and the new page rises from below.
 * It lives far from the hardware stations (x = OFFSET) so the two never overlap.
 */

export const OFFSET = 1000;
const HOLE_Z = -70;
const STREAKS = 900;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Where the quick transition is: 0 → 1 across break + journey, then the slowdown during assemble. */
function timeline() {
  const s = nav.get();
  const el = performance.now() - s.since;
  if (s.phase === "break") return { s, warp: clamp01(el / DURATION.break.short) * 0.25, dive: 0, slow: 0 };
  if (s.phase === "journey") {
    const u = clamp01(el / DURATION.journey.short);
    return { s, warp: 0.25 + u * 0.75, dive: u, slow: 0 };
  }
  if (s.phase === "assemble") return { s, warp: 1, dive: 1, slow: clamp01(el / DURATION.assemble.short) };
  return { s, warp: 0, dive: 0, slow: 1 };
}

/** Camera position for the quick transition: it falls towards the event horizon. */
export function hyperCameraZ() {
  const { dive, slow } = timeline();
  if (slow > 0) return 8; // the new page: back in front of the screen
  return 8 + (HOLE_Z + 4 - 8) * Math.pow(dive, 2.4);
}

/** Accretion disk: hot inner edge, cooler outer edge, Doppler-brightened on one side. */
function diskTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const cx = 256;
  for (let r = 256; r > 0; r--) {
    const t = r / 256;
    const a = t < 0.36 ? 0 : Math.pow(1 - (t - 0.36) / 0.64, 1.4);
    g.fillStyle = `rgba(${Math.round(255 * (0.55 + 0.45 * (1 - t)))},${Math.round(200 * (1 - t) + 80)},${Math.round(255 * t)},${a})`;
    g.beginPath();
    g.arc(cx, cx, r, 0, Math.PI * 2);
    g.fill();
  }
  // relativistic beaming: the side moving towards us is brighter
  const grd = g.createLinearGradient(0, 0, 512, 0);
  grd.addColorStop(0, "rgba(255,255,255,0.35)");
  grd.addColorStop(0.5, "rgba(255,255,255,0)");
  grd.addColorStop(1, "rgba(0,0,0,0.45)");
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function BlackHole() {
  const disk = useMemo(() => diskTexture(), []);
  const diskRef = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((_, dt) => {
    const { warp } = timeline();
    if (diskRef.current) diskRef.current.rotation.z += dt * (0.6 + warp * 3);
    if (halo.current) halo.current.opacity = 0.25 + warp * 0.5;
  });
  return (
    <group position={[OFFSET, 0, HOLE_Z]}>
      {/* event horizon */}
      <mesh>
        <sphereGeometry args={[3, 48, 48]} />
        <meshBasicMaterial color="#000000" fog={false} />
      </mesh>
      {/* photon ring: light bent around the hole */}
      <mesh>
        <torusGeometry args={[3.25, 0.06, 16, 96]} />
        <meshBasicMaterial color={new THREE.Color("#ffe8c4").multiplyScalar(4)} toneMapped={false} />
      </mesh>
      {/* accretion disk, tilted, plus its lensed image arching over the top */}
      <mesh ref={diskRef} rotation={[-1.25, 0, 0]}>
        <ringGeometry args={[3.6, 10, 128]} />
        <meshBasicMaterial map={disk} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} color={new THREE.Color(2.2, 1.8, 2.4)} />
      </mesh>
      <mesh rotation={[0.15, 0, 0]} position={[0, 0.4, -0.5]}>
        <ringGeometry args={[3.4, 6.5, 128, 1, 0, Math.PI]} />
        <meshBasicMaterial map={disk} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh>
        <sphereGeometry args={[7, 32, 32]} />
        <meshBasicMaterial ref={halo} color="#6d5dfc" transparent opacity={0.25} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.BackSide} />
      </mesh>
    </group>
  );
}

function prng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Stars on the edges of the view that stretch into light streaks, like the jump to lightspeed. */
function Streaks() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const init = useMemo(() => {
    const r = prng(17);
    return Array.from({ length: STREAKS }, () => {
      const a = r() * Math.PI * 2;
      // mostly on the edges: the center stays clear for the black hole and the page
      const rad = 3.2 + Math.pow(r(), 0.6) * 16;
      return { a, rad, z: -r() * 140, hue: r() };
    });
  }, []);
  // star positions change every frame: kept in a ref
  const seeds = useRef(init);
  const d = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const speed = useRef(0);
  useFrame(({ camera }, dt) => {
    const m = mesh.current;
    if (!m) return;
    const { warp, slow } = timeline();
    // accelerate into hyperspace, then drop out of it
    const target = slow > 0 ? 160 * Math.pow(1 - slow, 3) : 6 + Math.pow(warp, 2.2) * 240;
    speed.current += (target - speed.current) * Math.min(1, dt * 6);
    const v = speed.current;
    const cz = camera.position.z;
    seeds.current.forEach((p, i) => {
      p.z += v * dt;
      if (p.z > cz + 2) p.z -= 140;
      if (p.z < cz - 140) p.z += 140;
      // the streak length grows with speed: dots at rest, long lines at lightspeed
      const len = 0.08 + v * 0.06;
      d.position.set(OFFSET + Math.cos(p.a) * p.rad, Math.sin(p.a) * p.rad, p.z);
      d.scale.set(0.035, 0.035, len);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      const k = 1.4 + Math.min(3, v / 60);
      col.setRGB(0.75 + p.hue * 0.25, 0.85, 1).lerp(p.hue > 0.7 ? new THREE.Color("#8b7bff") : p.hue < 0.2 ? new THREE.Color("#22d3ee") : col, 0.5).multiplyScalar(k);
      m.setColorAt(i, col);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, STREAKS]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

export function Hyperspace() {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (group.current) group.current.visible = nav.get().mode === "short";
  });
  return (
    <group ref={group}>
      <BlackHole />
      <Streaks />
    </group>
  );
}
