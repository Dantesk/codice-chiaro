import { useMemo } from "react";
import * as THREE from "three";
// object library shared with the SMCreator reels
import type {} from "@react-three/fiber";

/*
 * Libreria di oggetti 3D costruiti con primitive di Three.js (niente modelli esterni da scaricare).
 * Ogni oggetto è alto circa 1 unità ed è centrato nell'origine.
 */

export const SHAPES = ["server", "database", "cloud", "agent", "user", "attacker", "laptop", "phone", "document", "email", "code", "lock", "key", "shield", "firewall", "bug", "package", "chip", "globe", "router", "eye", "cube", "sphere"] as const;
export type Shape3D = (typeof SHAPES)[number];

type P = { color: string; glow: number; accent: string; t: number };

function Mat({ color, glow, flat = true, opacity = 1 }: { color: string; glow: number; flat?: boolean; opacity?: number }) {
  return <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25 + glow * 0.5} flatShading={flat} metalness={0.25} roughness={0.45} transparent={opacity < 1} opacity={opacity} />;
}

function Lit({ color }: { color: string }) {
  return <meshBasicMaterial color={color} toneMapped={false} />;
}

const DARK = "#141826";

function Server({ color, glow, accent, t }: P) {
  return (
    <group>
      {[-0.36, 0, 0.36].map((y, i) => (
        <group key={i} position={[0, y, 0]}>
          <mesh>
            <boxGeometry args={[1, 0.3, 0.72]} />
            <Mat color={color} glow={glow} />
          </mesh>
          <mesh position={[0, 0, 0.365]}>
            <boxGeometry args={[0.92, 0.2, 0.01]} />
            <meshStandardMaterial color={DARK} />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[0.25 + k * 0.1, 0, 0.375]}>
              <sphereGeometry args={[0.025, 8, 8]} />
              <Lit color={(Math.floor(t / 6) + i + k) % 3 === 0 ? "#ffffff" : accent} />
            </mesh>
          ))}
          {[0, 1, 2, 3].map((k) => (
            <mesh key={`v${k}`} position={[-0.38 + k * 0.08, 0, 0.375]}>
              <boxGeometry args={[0.03, 0.14, 0.01]} />
              <meshStandardMaterial color="#3a4157" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Database({ color, glow, accent }: P) {
  return (
    <group>
      {[-0.32, 0, 0.32].map((y, i) => (
        <group key={i} position={[0, y, 0]}>
          <mesh>
            <cylinderGeometry args={[0.48, 0.48, 0.26, 40]} />
            <Mat color={color} glow={glow} flat={false} />
          </mesh>
          <mesh position={[0, 0.135, 0]}>
            <torusGeometry args={[0.48, 0.015, 8, 48]} />
            <Lit color={accent} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Cloud({ color, glow }: P) {
  const balls: [number, number, number, number][] = [
    [-0.42, -0.05, 0, 0.3],
    [-0.1, 0.12, 0.05, 0.4],
    [0.3, 0.05, 0, 0.34],
    [0.05, -0.12, 0.12, 0.32],
    [0.55, -0.12, 0, 0.22],
  ];
  return (
    <group>
      {balls.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[r, 24, 24]} />
          <Mat color={color} glow={glow} flat={false} />
        </mesh>
      ))}
    </group>
  );
}

function Agent({ color, glow, accent, t }: P) {
  return (
    <group>
      <mesh rotation={[t * 0.01, t * 0.02, 0]}>
        <icosahedronGeometry args={[0.45, 0]} />
        <Mat color={color} glow={glow + 0.4} />
      </mesh>
      <mesh rotation={[0, -t * 0.03, t * 0.01]}>
        <icosahedronGeometry args={[0.66, 1]} />
        <meshBasicMaterial color={accent} wireframe transparent opacity={0.6} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Person({ color, glow, hood }: P & { hood?: boolean }) {
  return (
    <group position={[0, -0.05, 0]}>
      <mesh position={[0, 0.34, 0]}>
        <sphereGeometry args={[0.21, 24, 24]} />
        <Mat color={hood ? DARK : color} glow={hood ? 0 : glow} flat={false} />
      </mesh>
      {hood && (
        <mesh position={[0, 0.4, -0.02]}>
          <coneGeometry args={[0.3, 0.62, 24, 1, true]} />
          <Mat color={color} glow={glow} flat={false} />
        </mesh>
      )}
      <mesh position={[0, -0.2, 0]}>
        <capsuleGeometry args={[0.3, 0.32, 8, 24]} />
        <Mat color={color} glow={glow} flat={false} />
      </mesh>
    </group>
  );
}

function Screen({ w, h, accent, t, seed = 1 }: { w: number; h: number; accent: string; t: number; seed?: number }) {
  const rows = Math.max(3, Math.round(h / 0.11));
  return (
    <group>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color="#0b0e18" />
      </mesh>
      {Array.from({ length: rows }, (_, i) => {
        const len = 0.25 + (((i + 1) * 37 * seed) % 60) / 100;
        const show = Math.min(1, Math.max(0, (t - i * 3) / 6));
        return (
          <mesh key={i} position={[-w / 2 + 0.06 + (len * w * 0.85 * show) / 2, h / 2 - 0.08 - i * (h - 0.12) / rows, 0.002]}>
            <planeGeometry args={[Math.max(0.001, len * w * 0.85 * show), 0.035]} />
            <Lit color={i % 3 === 0 ? accent : "#8b93a8"} />
          </mesh>
        );
      })}
    </group>
  );
}

function Laptop({ color, glow, accent, t }: P) {
  return (
    <group position={[0, -0.2, 0]}>
      <mesh>
        <boxGeometry args={[1.1, 0.05, 0.75]} />
        <Mat color={color} glow={glow} />
      </mesh>
      <group position={[0, 0.36, -0.37]} rotation={[-0.22, 0, 0]}>
        <mesh>
          <boxGeometry args={[1.1, 0.72, 0.04]} />
          <Mat color={color} glow={glow} />
        </mesh>
        <group position={[0, 0, 0.022]}>
          <Screen w={1} h={0.62} accent={accent} t={t} />
        </group>
      </group>
    </group>
  );
}

function Phone({ color, glow, accent, t }: P) {
  return (
    <group>
      <mesh>
        <boxGeometry args={[0.5, 0.95, 0.06]} />
        <Mat color={color} glow={glow} />
      </mesh>
      <group position={[0, 0, 0.032]}>
        <Screen w={0.42} h={0.82} accent={accent} t={t} seed={3} />
      </group>
    </group>
  );
}

function Code({ color, glow, accent, t }: P) {
  return (
    <group>
      <mesh>
        <boxGeometry args={[1.2, 0.8, 0.06]} />
        <Mat color={color} glow={glow} />
      </mesh>
      <group position={[0, 0, 0.032]}>
        <Screen w={1.1} h={0.7} accent={accent} t={t} seed={7} />
      </group>
      <mesh position={[0, -0.52, -0.05]}>
        <boxGeometry args={[0.1, 0.25, 0.06]} />
        <Mat color={color} glow={glow} />
      </mesh>
    </group>
  );
}

function Document({ color, glow }: P) {
  return (
    <group>
      <mesh>
        <boxGeometry args={[0.68, 0.9, 0.04]} />
        <meshStandardMaterial color="#e8ecf5" emissive="#e8ecf5" emissiveIntensity={0.15} />
      </mesh>
      <mesh position={[0, 0.3, 0.022]}>
        <planeGeometry args={[0.46, 0.06]} />
        <Mat color={color} glow={glow + 0.5} />
      </mesh>
      {[0.14, 0.03, -0.08, -0.19, -0.3].map((y, i) => (
        <mesh key={i} position={[-0.03 * (i % 2), y, 0.022]}>
          <planeGeometry args={[0.5 - 0.06 * (i % 2), 0.035]} />
          <meshBasicMaterial color="#8b93a8" />
        </mesh>
      ))}
    </group>
  );
}

function Email({ color, glow }: P) {
  return (
    <group>
      <mesh>
        <boxGeometry args={[1, 0.65, 0.05]} />
        <meshStandardMaterial color="#e8ecf5" emissive="#e8ecf5" emissiveIntensity={0.12} />
      </mesh>
      {[1, -1].map((d) => (
        <mesh key={d} position={[d * 0.24, 0.1, 0.03]} rotation={[0, 0, d * 0.58]}>
          <boxGeometry args={[0.6, 0.04, 0.02]} />
          <Mat color={color} glow={glow + 0.3} />
        </mesh>
      ))}
    </group>
  );
}

function Lock({ color, glow }: P) {
  return (
    <group position={[0, -0.12, 0]}>
      <mesh>
        <boxGeometry args={[0.72, 0.56, 0.3]} />
        <Mat color={color} glow={glow} />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <torusGeometry args={[0.24, 0.06, 12, 32, Math.PI]} />
        <meshStandardMaterial color="#cfd6e6" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.03, 0.155]}>
        <circleGeometry args={[0.07, 20]} />
        <meshBasicMaterial color={DARK} />
      </mesh>
      <mesh position={[0, -0.09, 0.155]}>
        <planeGeometry args={[0.05, 0.16]} />
        <meshBasicMaterial color={DARK} />
      </mesh>
    </group>
  );
}

function Key({ color, glow }: P) {
  return (
    <group rotation={[0, 0, 0.5]}>
      <mesh position={[-0.38, 0, 0]}>
        <torusGeometry args={[0.2, 0.07, 12, 32]} />
        <Mat color={color} glow={glow} flat={false} />
      </mesh>
      <mesh position={[0.15, 0, 0]}>
        <boxGeometry args={[0.66, 0.1, 0.08]} />
        <Mat color={color} glow={glow} />
      </mesh>
      {[0.32, 0.44].map((x) => (
        <mesh key={x} position={[x, -0.1, 0]}>
          <boxGeometry args={[0.07, 0.14, 0.08]} />
          <Mat color={color} glow={glow} />
        </mesh>
      ))}
    </group>
  );
}

function Shield({ color, glow }: P) {
  const geom = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.5);
    s.quadraticCurveTo(0.25, 0.42, 0.42, 0.45);
    s.quadraticCurveTo(0.44, -0.1, 0, -0.52);
    s.quadraticCurveTo(-0.44, -0.1, -0.42, 0.45);
    s.quadraticCurveTo(-0.25, 0.42, 0, 0.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3 });
    g.center();
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={geom}>
        <Mat color={color} glow={glow} flat={false} />
      </mesh>
      <mesh position={[0, 0.02, 0.11]} rotation={[0, 0, -0.78]}>
        <boxGeometry args={[0.08, 0.3, 0.02]} />
        <Lit color="#ffffff" />
      </mesh>
      <mesh position={[-0.11, -0.04, 0.11]} rotation={[0, 0, 0.78]}>
        <boxGeometry args={[0.08, 0.16, 0.02]} />
        <Lit color="#ffffff" />
      </mesh>
    </group>
  );
}

function Firewall({ color, glow }: P) {
  return (
    <group>
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2].map((c) => (
          <mesh key={`${r}-${c}`} position={[(c - 1) * 0.36 + (r % 2 ? 0.18 : 0) - 0.09, (r - 1.5) * 0.24, 0]}>
            <boxGeometry args={[0.33, 0.21, 0.3]} />
            <Mat color={color} glow={glow * (0.6 + ((r + c) % 2) * 0.4)} />
          </mesh>
        )),
      )}
    </group>
  );
}

function Bug({ color, glow, t }: P) {
  const wiggle = Math.sin(t * 0.5) * 0.15;
  return (
    <group>
      <mesh scale={[0.32, 0.26, 0.42]}>
        <sphereGeometry args={[1, 24, 24]} />
        <Mat color={color} glow={glow} flat={false} />
      </mesh>
      <mesh position={[0, 0.05, 0.45]}>
        <sphereGeometry args={[0.16, 16, 16]} />
        <Mat color={color} glow={glow} flat={false} />
      </mesh>
      {[-0.2, 0, 0.2].flatMap((z, i) =>
        [1, -1].map((d) => (
          <mesh key={`${i}${d}`} position={[d * 0.36, -0.08, z]} rotation={[0, 0, d * (0.9 + (i % 2 ? wiggle : -wiggle))]}>
            <cylinderGeometry args={[0.025, 0.025, 0.36, 6]} />
            <meshStandardMaterial color={DARK} />
          </mesh>
        )),
      )}
      {[1, -1].map((d) => (
        <mesh key={`a${d}`} position={[d * 0.08, 0.22, 0.58]} rotation={[0.6, 0, d * -0.4]}>
          <cylinderGeometry args={[0.012, 0.012, 0.25, 6]} />
          <meshStandardMaterial color={DARK} />
        </mesh>
      ))}
    </group>
  );
}

function Package({ color, glow }: P) {
  return (
    <group>
      <mesh>
        <boxGeometry args={[0.8, 0.8, 0.8]} />
        <meshStandardMaterial color="#c79a5b" emissive="#c79a5b" emissiveIntensity={0.15} roughness={0.8} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.16, 0.81, 0.81]} />
        <Mat color={color} glow={glow} />
      </mesh>
    </group>
  );
}

function Chip({ color, glow, accent }: P) {
  return (
    <group rotation={[0.5, 0, 0]}>
      <mesh>
        <boxGeometry args={[0.8, 0.8, 0.12]} />
        <meshStandardMaterial color="#1c2130" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.065]}>
        <planeGeometry args={[0.42, 0.42]} />
        <Mat color={color} glow={glow + 0.6} />
      </mesh>
      {[-0.27, -0.09, 0.09, 0.27].flatMap((o) =>
        [0, 1, 2, 3].map((side) => {
          const pos: [number, number, number] = side === 0 ? [o, 0.46, 0] : side === 1 ? [o, -0.46, 0] : side === 2 ? [0.46, o, 0] : [-0.46, o, 0];
          return (
            <mesh key={`${o}${side}`} position={pos}>
              <boxGeometry args={side < 2 ? [0.06, 0.14, 0.04] : [0.14, 0.06, 0.04]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.4} />
            </mesh>
          );
        }),
      )}
    </group>
  );
}

function Globe({ color, glow, t }: P) {
  return (
    <group rotation={[0.3, t * 0.01, 0]}>
      <mesh>
        <sphereGeometry args={[0.5, 32, 32]} />
        <Mat color={color} glow={glow * 0.5} flat={false} opacity={0.45} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.52, 16, 12]} />
        <meshBasicMaterial color={color} wireframe transparent opacity={0.7} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Router({ color, glow, accent, t }: P) {
  return (
    <group position={[0, -0.15, 0]}>
      <mesh>
        <boxGeometry args={[1, 0.22, 0.62]} />
        <Mat color={color} glow={glow} />
      </mesh>
      {[-0.35, 0.35].map((x) => (
        <mesh key={x} position={[x, 0.36, -0.2]}>
          <cylinderGeometry args={[0.03, 0.03, 0.55, 8]} />
          <meshStandardMaterial color="#cfd6e6" />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh key={k} position={[-0.3 + k * 0.15, 0, 0.315]}>
          <sphereGeometry args={[0.03, 8, 8]} />
          <Lit color={(Math.floor(t / 5) + k) % 2 ? accent : "#3a4157"} />
        </mesh>
      ))}
    </group>
  );
}

function Eye({ color, glow, t }: P) {
  const look = Math.sin(t * 0.06) * 0.08;
  return (
    <group>
      <mesh scale={[0.62, 0.36, 0.3]}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshStandardMaterial color="#e8ecf5" emissive="#e8ecf5" emissiveIntensity={0.15} />
      </mesh>
      <mesh position={[look, 0, 0.27]}>
        <circleGeometry args={[0.2, 32]} />
        <Mat color={color} glow={glow + 0.5} />
      </mesh>
      <mesh position={[look, 0, 0.275]}>
        <circleGeometry args={[0.09, 24]} />
        <meshBasicMaterial color="#05060a" />
      </mesh>
    </group>
  );
}

export function ShapeMesh({ shape, ...p }: P & { shape: Shape3D }) {
  switch (shape) {
    case "server":
      return <Server {...p} />;
    case "database":
      return <Database {...p} />;
    case "cloud":
      return <Cloud {...p} />;
    case "agent":
      return <Agent {...p} />;
    case "user":
      return <Person {...p} />;
    case "attacker":
      return <Person {...p} hood />;
    case "laptop":
      return <Laptop {...p} />;
    case "phone":
      return <Phone {...p} />;
    case "document":
      return <Document {...p} />;
    case "email":
      return <Email {...p} />;
    case "code":
      return <Code {...p} />;
    case "lock":
      return <Lock {...p} />;
    case "key":
      return <Key {...p} />;
    case "shield":
      return <Shield {...p} />;
    case "firewall":
      return <Firewall {...p} />;
    case "bug":
      return <Bug {...p} />;
    case "package":
      return <Package {...p} />;
    case "chip":
      return <Chip {...p} />;
    case "globe":
      return <Globe {...p} />;
    case "router":
      return <Router {...p} />;
    case "eye":
      return <Eye {...p} />;
    case "sphere":
      return (
        <mesh>
          <sphereGeometry args={[0.5, 32, 32]} />
          <Mat color={p.color} glow={p.glow} flat={false} />
        </mesh>
      );
    default:
      return (
        <mesh>
          <boxGeometry args={[0.8, 0.8, 0.8]} />
          <Mat color={p.color} glow={p.glow} />
        </mesh>
      );
  }
}
