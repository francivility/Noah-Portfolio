import { useMemo } from 'react';
import * as THREE from 'three';
import { LEAF_COUNT, LEAF_SEGMENTS } from '../../lib/clover';

export type ThemeName = 'dark' | 'light';

/** Gentle organic bend: crease along the midrib, cupped edges, leaf rising outward. */
function bend(geo: THREE.BufferGeometry, scaleZ = 1) {
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i) * scaleZ;
    p.setZ(i, z + 0.22 * x * x + 0.11 * Math.abs(x) + 0.14 * y);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function leafShape(scale = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  // SVG space grows toward -y; three.js grows toward +y, so flip y.
  for (const [x1, y1, x2, y2, x, y] of LEAF_SEGMENTS) {
    s.bezierCurveTo(x1 * scale, -y1 * scale, x2 * scale, -y2 * scale, x * scale, -y * scale);
  }
  return s;
}

/** Points on each leaf where dew drops sit (leaf-local x, y along the leaf). */
const DEW: Array<[leaf: number, x: number, y: number, r: number]> = [
  [0, 0.16, 0.62, 0.055],
  [0, -0.22, 0.8, 0.03],
  [1, -0.12, 0.45, 0.04],
  [2, 0.2, 0.74, 0.048],
  [3, -0.05, 0.86, 0.028],
  [3, 0.24, 0.5, 0.036],
  [4, -0.2, 0.66, 0.05],
];

// heart = tiny yellow centre bead (isolated accent); veins stay pale green — no yellow on the leaves
const PALETTE: Record<ThemeName, { shell: string; core: string; emissive: string; stem: string; heart: string; vein: string }> = {
  dark: { shell: '#dcebe2', core: '#3f7a5e', emissive: '#5e8f77', stem: '#3f6e57', heart: '#e8d45c', vein: '#e2eee7' },
  light: { shell: '#eef5f0', core: '#2f6b4f', emissive: '#4f8a6c', stem: '#3f6e57', heart: '#e6cc32', vein: '#f5f8f6' },
};

export function CloverSculpture({ theme }: { theme: ThemeName }) {
  const c = PALETTE[theme];

  const { shellGeo, coreGeo, veinGeo, stemGeo } = useMemo(() => {
    const shellGeo = bend(
      new THREE.ExtrudeGeometry(leafShape(1), {
        depth: 0.04,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.03,
        bevelSegments: 6,
        curveSegments: 40,
        steps: 1,
      }).translate(0, 0, -0.02),
    );
    const coreGeo = bend(new THREE.ShapeGeometry(leafShape(0.9), 40));
    // midrib vein
    const vein = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.06, 0),
      new THREE.Vector3(0, 0.45, 0),
      new THREE.Vector3(0, 0.8, 0),
    ]);
    const veinGeo = new THREE.TubeGeometry(vein, 24, 0.008, 6, false);
    const vp = veinGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < vp.count; i++) vp.setZ(i, vp.getZ(i) + 0.14 * vp.getY(i) + 0.012);

    const stem = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.04),
      new THREE.Vector3(0.04, -0.06, -0.3),
      new THREE.Vector3(0.14, -0.1, -0.75),
      new THREE.Vector3(0.1, -0.05, -1.2),
    ]);
    const stemGeo = new THREE.TubeGeometry(stem, 48, 0.035, 12, false);
    return { shellGeo, coreGeo, veinGeo, stemGeo };
  }, []);

  const dewPositions = useMemo(
    () =>
      DEW.map(([leaf, x, y, r]) => {
        const z = 0.22 * x * x + 0.11 * Math.abs(x) + 0.14 * y + 0.07 + r * 0.6;
        const v = new THREE.Vector3(x, y, z);
        v.applyAxisAngle(new THREE.Vector3(0, 0, 1), (leaf / LEAF_COUNT) * Math.PI * 2);
        return { pos: v.toArray() as [number, number, number], r };
      }),
    [],
  );

  return (
    <group>
      {Array.from({ length: LEAF_COUNT }, (_, i) => (
        <group key={i} rotation={[0, 0, (i / LEAF_COUNT) * Math.PI * 2]}>
          {/* emerald core (seen through the glass shell) */}
          <mesh geometry={coreGeo} renderOrder={1}>
            <meshStandardMaterial
              color={c.core}
              emissive={c.emissive}
              emissiveIntensity={theme === 'dark' ? 0.42 : 0.2}
              roughness={0.35}
              metalness={0.1}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={veinGeo} renderOrder={2}>
            <meshStandardMaterial color={c.vein} emissive={c.vein} emissiveIntensity={0.2} roughness={0.3} />
          </mesh>
          {/* glass shell */}
          <mesh geometry={shellGeo} renderOrder={3}>
            <meshPhysicalMaterial
              color={c.shell}
              transparent
              opacity={theme === 'dark' ? 0.4 : 0.42}
              roughness={0.04}
              metalness={0}
              clearcoat={1}
              clearcoatRoughness={0.03}
              iridescence={0.6}
              iridescenceIOR={1.35}
              specularIntensity={1}
              envMapIntensity={2.4}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}

      {/* dewdrops */}
      {dewPositions.map((d, i) => (
        <mesh key={i} position={d.pos} renderOrder={4}>
          <sphereGeometry args={[d.r, 24, 16]} />
          <meshPhysicalMaterial
            color="#ffffff"
            transparent
            opacity={0.45}
            roughness={0}
            clearcoat={1}
            ior={1.33}
            envMapIntensity={4}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* heart of the clover */}
      <mesh position={[0, 0, 0.06]}>
        <sphereGeometry args={[0.07, 32, 16]} />
        <meshPhysicalMaterial color={c.heart} metalness={0.8} roughness={0.2} clearcoat={1} envMapIntensity={2} />
      </mesh>

      <mesh geometry={stemGeo}>
        <meshStandardMaterial color={c.stem} roughness={0.45} emissive={c.stem} emissiveIntensity={0.15} />
      </mesh>
    </group>
  );
}
