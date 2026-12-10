/**
 * Shared 5-leaf clover geometry — used by the SVG brand mark AND the 3D sculpture
 * so the logo and the WebGL centerpiece are exactly the same silhouette.
 *
 * One heart-shaped leaf, tip at the origin, growing "up" (negative y in SVG space),
 * total length 1. Five copies rotated by 72° make the clover.
 */
export type Seg = [number, number, number, number, number, number];

const W = 0.47; // half-width of a leaf lobe (0.52 would make leaves touch)

export const LEAF_SEGMENTS: Seg[] = [
  [-0.12, -0.18, -W, -0.42, -W, -0.72],
  [-W, -0.93, -0.34, -1.02, -0.19, -1.0],
  [-0.09, -0.99, -0.03, -0.93, 0, -0.84],
  [0.03, -0.93, 0.09, -0.99, 0.19, -1.0],
  [0.34, -1.02, W, -0.93, W, -0.72],
  [W, -0.42, 0.12, -0.18, 0, 0],
];

export const LEAF_COUNT = 5;

/** SVG path for a single leaf at a given scale. */
export function leafPath(scale = 40): string {
  const f = (n: number) => +(n * scale).toFixed(2);
  return (
    'M0 0 ' +
    LEAF_SEGMENTS.map((s) => `C${f(s[0])} ${f(s[1])} ${f(s[2])} ${f(s[3])} ${f(s[4])} ${f(s[5])}`).join(' ') +
    ' Z'
  );
}

/** Midrib (vein) line for a leaf — a subtle botanical detail. */
export function veinPath(scale = 40): string {
  return `M0 ${(-0.08 * scale).toFixed(2)} L0 ${(-0.8 * scale).toFixed(2)}`;
}
