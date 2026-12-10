/**
 * Hero WebGL layer:
 *  - one large glass/emerald 5-leaf clover anchored above the NOAH headline
 *  - a field of small 5-leaf clovers dancing on the wind (one InstancedMesh = one draw call)
 *
 * Input: mouse move, touch drag and taps (a tap sends a gust through the field and spins the
 * main clover), scroll parallax. Pauses when off-screen, adapts DPR to the device's frame rate.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CloverSculpture, type ThemeName } from './CloverSculpture';
import { useInView, useReducedMotion, useTheme } from './hooks';
import { LEAF_COUNT, LEAF_SEGMENTS } from '../../lib/clover';

/* ---------------- shared input state ---------------- */
type Input = { x: number; y: number; sx: number; sy: number; gust: number; gx: number; gy: number; spin: number };
function useInput(hostRef: React.RefObject<HTMLElement | null>) {
  const input = useRef<Input>({ x: 0, y: 0, sx: 0, sy: 0, gust: 0, gx: 0, gy: 0, spin: 0 });
  useEffect(() => {
    const set = (cx: number, cy: number) => {
      input.current.x = (cx / innerWidth) * 2 - 1;
      input.current.y = (cy / innerHeight) * 2 - 1;
    };
    const onMove = (e: PointerEvent) => set(e.clientX, e.clientY);
    const onTouch = (e: TouchEvent) => e.touches[0] && set(e.touches[0].clientX, e.touches[0].clientY);
    const onTap = (e: PointerEvent) => {
      const host = hostRef.current;
      if (!host) return;
      const r = host.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom) return;
      set(e.clientX, e.clientY);
      input.current.gust = 1;
      input.current.gx = input.current.x;
      input.current.gy = input.current.y;
      input.current.spin = 1;
    };
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('touchmove', onTouch, { passive: true });
    addEventListener('pointerdown', onTap, { passive: true });
    return () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('touchmove', onTouch);
      removeEventListener('pointerdown', onTap);
    };
  }, [hostRef]);
  return input;
}

/* ---------------- main clover ---------------- */
function MainClover({ theme, input, reduced }: { theme: ThemeName; input: React.RefObject<Input>; reduced: boolean }) {
  const pos = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const { viewport, size } = useThree();
  const anchor = useRef({ x: 0, y: 1, s: 0.8 });
  const spinVel = useRef(0);

  useEffect(() => {
    const el = document.querySelector<HTMLElement>('[data-clover-anchor]');
    const canvas = document.querySelector<HTMLElement>('[data-clover-layer]');
    if (!el || !canvas) return;
    const measure = () => {
      const a = el.getBoundingClientRect();
      const c = canvas.getBoundingClientRect();
      if (!c.width) return;
      const ppu = c.width / viewport.width;
      anchor.current = {
        x: (a.left + a.width / 2 - (c.left + c.width / 2)) / ppu,
        y: -(a.top + a.height / 2 - (c.top + c.height / 2)) / ppu,
        s: (Math.min(a.width, a.height) / 2) / ppu,
      };
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [viewport.width, size.width]);

  useFrame((state, delta) => {
    const d = Math.min(delta, 1 / 30);
    const inp = input.current!;
    const A = anchor.current;
    const scroll = Math.min(1.5, scrollY / Math.max(1, innerHeight));
    if (inp.spin > 0) {
      spinVel.current += inp.spin * 6;
      inp.spin = 0;
    }
    spinVel.current *= 0.95;
    if (pos.current) {
      const bob = reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.9) * 0.08;
      pos.current.position.set(A.x + inp.sx * 0.12, A.y + bob + scroll * 1.4, 0);
      pos.current.scale.setScalar(A.s * (1 - scroll * 0.2));
    }
    if (tilt.current) {
      // resting 3/4 angle so the glass depth reads, leaning toward the cursor / finger
      tilt.current.rotation.x = THREE.MathUtils.lerp(tilt.current.rotation.x, -0.75 + inp.sy * 0.5, 0.08);
      tilt.current.rotation.y = THREE.MathUtils.lerp(tilt.current.rotation.y, 0.4 + inp.sx * 0.7, 0.08);
    }
    if (spin.current) spin.current.rotation.z += d * ((reduced ? 0 : 0.22) + scroll * 1.2 + spinVel.current);
  });

  return (
    <group ref={pos}>
      <group ref={tilt}>
        <group ref={spin}>
          <CloverSculpture theme={theme} />
        </group>
      </group>
    </group>
  );
}

/* ---------------- dancing clover field ---------------- */
function smallCloverGeometry() {
  const leaves: THREE.BufferGeometry[] = [];
  for (let i = 0; i < LEAF_COUNT; i++) {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    for (const [x1, y1, x2, y2, x, y] of LEAF_SEGMENTS) s.bezierCurveTo(x1, -y1, x2, -y2, x, -y);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 8 });
    // slight cup so leaves catch light as they tumble
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < p.count; v++) p.setZ(v, p.getZ(v) + 0.18 * p.getX(v) ** 2 + 0.1 * p.getY(v));
    g.rotateZ((i / LEAF_COUNT) * Math.PI * 2);
    leaves.push(g);
  }
  const merged = mergeGeometries(leaves)!;
  merged.computeVertexNormals();
  return merged;
}

const FIELD_COLORS: Record<ThemeName, string[]> = {
  // deep pine · cool pine · muted eucalyptus · soft sage · cool mint · pale mist
  dark: ['#2f5e48', '#3f7a5e', '#7fa894', '#b7d2c3', '#9cc7b1', '#d6e6dc'],
  light: ['#24553f', '#3f7a5e', '#5e8f77', '#8fb3a1', '#6b9481', '#2f6b4f'],
};

type Seed = { x: number; y: number; z: number; s: number; ph: number; rx: number; ry: number; rz: number; speed: number; vx: number; vy: number };

/** Soft radial glow texture (64px, generated once) for the bioluminescent halos. */
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function CloverField({ count, theme, input, reduced }: { count: number; theme: ThemeName; input: React.RefObject<Input>; reduced: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const halo = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(smallCloverGeometry, []);
  const haloGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const haloTex = useMemo(glowTexture, []);
  const haloDummy = useMemo(() => new THREE.Object3D(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const { camera, viewport } = useThree();
  const cam = camera as THREE.PerspectiveCamera;

  const halfW = (z: number) => Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * (cam.position.z - z) * viewport.aspect;
  const halfH = (z: number) => Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * (cam.position.z - z);

  const seeds = useMemo<Seed[]>(() => {
    const r = (a: number, b: number) => a + Math.random() * (b - a);
    return Array.from({ length: count }, () => {
      const z = r(-5, 2.5);
      return {
        x: r(-1, 1), // normalised across the visible width at this depth
        y: r(-1, 1),
        z,
        s: r(0.09, 0.22) * (1 + (z + 5) * 0.04),
        ph: r(0, Math.PI * 2),
        rx: r(0.4, 1.2),
        ry: r(-0.9, 0.9),
        rz: r(-0.6, 0.6),
        speed: r(0.6, 1.3),
        vx: 0,
        vy: 0,
      };
    });
  }, [count]);

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const palette = FIELD_COLORS[theme];
    const glow = theme === 'dark' ? ['#b9d8c8', '#c7ddd0', '#e2eee7', '#9cc7b1', '#8fb3a1'] : ['#4f8a6c', '#6f9a85', '#8fb3a1', '#5e8f77', '#3f7a5e'];
    const c = new THREE.Color();
    seeds.forEach((_, i) => {
      // stable per-clover variation in lightness/saturation so the field looks layered, not flat
      const jitter = ((i * 0.618034) % 1) - 0.5;
      m.setColorAt(i, c.set(palette[i % palette.length]).offsetHSL(0, jitter * 0.06, jitter * 0.1));
      halo.current?.setColorAt(i, c.set(glow[i % glow.length]));
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (halo.current?.instanceColor) halo.current.instanceColor.needsUpdate = true;
  }, [theme, seeds]);

  useFrame((state, delta) => {
    const m = mesh.current;
    if (!m) return;
    const d = Math.min(delta, 1 / 30);
    const t = state.clock.elapsedTime;
    const inp = input.current!;
    inp.sx += (inp.x - inp.sx) * 0.06;
    inp.sy += (inp.y - inp.sy) * 0.06;
    inp.gust *= 0.965;
    const scroll = Math.min(1.5, scrollY / Math.max(1, innerHeight));
    const wind = reduced ? 0 : 0.05 + Math.sin(t * 0.23) * 0.025 + inp.gust * 0.5;

    seeds.forEach((sd, i) => {
      const hw = halfW(sd.z) + 0.6;
      const hh = halfH(sd.z) + 0.6;
      const depth = (sd.z + 5) / 7.5; // 0 far → 1 near
      if (!reduced) {
        // wind drift + gentle fall, wrap around the edges
        sd.x += ((wind * sd.speed) / hw) * d * 3;
        sd.y -= (0.012 * sd.speed) * d * 3;
        // tap gust pushes clovers away from the tap point
        if (inp.gust > 0.05) {
          const dx = sd.x - inp.gx;
          const dy = sd.y + inp.gy;
          const dist = Math.hypot(dx, dy) + 0.15;
          sd.vx += (dx / dist) * inp.gust * 0.05 * (1.2 - Math.min(1, dist));
          sd.vy += (dy / dist) * inp.gust * 0.05 * (1.2 - Math.min(1, dist));
        }
        sd.x += sd.vx * d;
        sd.y += sd.vy * d;
        sd.vx *= 0.96;
        sd.vy *= 0.96;
        if (sd.x > 1.08) sd.x = -1.08;
        if (sd.x < -1.08) sd.x = 1.08;
        if (sd.y < -1.08) sd.y = 1.08;
        if (sd.y > 1.08) sd.y = -1.08;
      }
      const sway = reduced ? 0 : Math.sin(t * 0.7 * sd.speed + sd.ph) * 0.25;
      dummy.position.set(
        sd.x * hw + sway + inp.sx * depth * 0.5,
        sd.y * hh + Math.cos(t * 0.9 * sd.speed + sd.ph) * 0.12 - inp.sy * depth * 0.35 + scroll * (1 + depth * 2),
        sd.z,
      );
      dummy.rotation.set(
        Math.sin(t * sd.rx + sd.ph) * 1.1,
        t * sd.ry + sd.ph,
        t * sd.rz + sd.ph + inp.gust * 2,
      );
      dummy.scale.setScalar(sd.s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);

      // camera-facing glow behind each clover, gently pulsing
      const pulse = reduced ? 1 : 1 + Math.sin(t * 1.6 * sd.speed + sd.ph) * 0.18;
      haloDummy.position.copy(dummy.position);
      haloDummy.position.z -= 0.02;
      haloDummy.scale.setScalar(sd.s * 3.4 * pulse);
      haloDummy.updateMatrix();
      halo.current?.setMatrixAt(i, haloDummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    if (halo.current) halo.current.instanceMatrix.needsUpdate = true;
  });

  const dark = theme === 'dark';
  return (
    <>
      <instancedMesh ref={halo} args={[haloGeo, undefined, count]} frustumCulled={false} renderOrder={-1}>
        <meshBasicMaterial
          map={haloTex}
          transparent
          depthWrite={false}
          opacity={dark ? 0.42 : 0.26}
          blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh ref={mesh} args={[geo, undefined, count]} frustumCulled={false}>
        <meshStandardMaterial
          roughness={0.35}
          metalness={0.05}
          side={THREE.DoubleSide}
          emissive={dark ? '#1f5a35' : '#4f8a6c'}
          emissiveIntensity={dark ? 0.4 : 0.12}
        />
      </instancedMesh>
    </>
  );
}

function Lighting({ theme }: { theme: ThemeName }) {
  const dark = theme === 'dark';
  return (
    <>
      <ambientLight intensity={dark ? 0.45 : 0.85} />
      <directionalLight position={[-4, 5, 5]} intensity={dark ? 1.6 : 2.2} color="#fdfff0" />
      <spotLight position={[2, 3, -6]} angle={0.6} penumbra={1} intensity={dark ? 60 : 30} color="#9cc7b1" />
      <pointLight position={[-3, -2, -3]} intensity={dark ? 18 : 8} color="#9cc7b1" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 5, -4]} scale={[10, 4, 1]} color="#f4fff0" />
        <Lightformer form="ring" intensity={3} position={[-5, 1, 3]} scale={3} color="#f4f7f5" />
        <Lightformer form="rect" intensity={1.6} position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} color="#b7d2c3" />
      </Environment>
    </>
  );
}

export default function HeroClover() {
  const wrap = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLElement | null>(null);
  const inView = useInView(wrap);
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [dpr, setDpr] = useState(1.5);
  const [count, setCount] = useState(24);

  useEffect(() => {
    host.current = wrap.current?.closest('section') ?? null;
    const w = innerWidth;
    const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4;
    setCount(w < 640 ? 12 : w < 1024 ? 18 : lowPower ? 18 : 28);
    setDpr(Math.min(devicePixelRatio || 1, w < 1024 ? 1.5 : 1.75));
  }, []);

  const input = useInput(host);

  return (
    <div ref={wrap} aria-hidden="true" className="h-full w-full transition-opacity duration-1000" style={{ opacity: ready ? 1 : 0 }}>
      <Canvas
        dpr={dpr}
        camera={{ position: [0, 0, 8], fov: 35 }}
        gl={{ antialias: dpr < 1.5, alpha: true, powerPreference: 'high-performance' }}
        frameloop={inView ? 'always' : 'never'}
        style={{ pointerEvents: 'none' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          requestAnimationFrame(() => setReady(true));
        }}
      >
        <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(1, d - 0.25))} onIncline={() => setDpr((d) => Math.min(1.75, d + 0.25))} />
        <Lighting theme={theme} />
        <MainClover theme={theme} input={input} reduced={reduced} />
        <CloverField count={reduced ? Math.min(count, 10) : count} theme={theme} input={input} reduced={reduced} />
      </Canvas>
    </div>
  );
}
