import type { EmblemMotif } from "@/config/branches";

/**
 * Original stylized emblem motifs, defined as polylines in a [-1, 1] square.
 * One source of truth rendered two ways: SVG strokes in the DOM (loading etch,
 * branch tiles) and engraved Line geometry on the 3D medallion.
 *
 * These are deliberately abstract — NOT reproductions of DoD insignia (see the
 * legal note in branches.ts). Swap via BranchTheme.emblemAsset when licensed.
 */

export type Polyline = [number, number][];

function arc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  segments = 28,
): Polyline {
  const pts: Polyline = [];
  for (let i = 0; i <= segments; i++) {
    const a = ((startDeg + ((endDeg - startDeg) * i) / segments) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function star(points: number, rOuter: number, rInner: number): Polyline {
  const pts: Polyline = [];
  for (let i = 0; i <= points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (i * Math.PI) / points - Math.PI / 2;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return pts;
}

export const EMBLEM_MOTIFS: Record<EmblemMotif, Polyline[]> = {
  // Army — five-point star abstraction in a ring
  star: [star(5, 0.62, 0.26), arc(0, 0, 0.85, 0, 360)],

  // Navy — anchor motif: ring, shaft, crossbar, curved flukes
  anchor: [
    arc(0, 0.62, 0.16, 0, 360), // ring
    [
      [0, 0.46],
      [0, -0.55],
    ], // shaft
    [
      [-0.34, 0.18],
      [0.34, 0.18],
    ], // crossbar
    arc(0, -0.18, 0.52, 215, 325), // flukes sweep
    [
      [-0.42, -0.42],
      [-0.3, -0.24],
    ], // left barb
    [
      [0.42, -0.42],
      [0.3, -0.24],
    ], // right barb
  ],

  // Marines — eagle/chevron abstraction: three rising chevrons under a star
  "eagle-chevron": [
    star(5, 0.2, 0.085).map(([x, y]) => [x, y + 0.62] as [number, number]),
    [
      [-0.62, 0.05],
      [0, 0.38],
      [0.62, 0.05],
    ],
    [
      [-0.62, -0.25],
      [0, 0.08],
      [0.62, -0.25],
    ],
    [
      [-0.62, -0.55],
      [0, -0.22],
      [0.62, -0.55],
    ],
  ],

  // Air Force — delta wing abstraction
  wings: [
    [
      [0, 0.7],
      [-0.66, -0.38],
      [-0.22, -0.38],
      [0, -0.06],
      [0.22, -0.38],
      [0.66, -0.38],
      [0, 0.7],
    ],
    [
      [-0.85, -0.56],
      [0.85, -0.56],
    ], // horizon line
  ],

  // Coast Guard — ship's helm / rescue ring motif
  helm: [
    arc(0, 0, 0.55, 0, 360),
    arc(0, 0, 0.3, 0, 360),
    ...Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return [
        [0.3 * Math.cos(a), 0.3 * Math.sin(a)],
        [0.82 * Math.cos(a), 0.82 * Math.sin(a)],
      ] as Polyline;
    }),
  ],

  // Space Force — orbit ring crossing a delta, star above
  orbit: [
    [
      [0, 0.55],
      [-0.5, -0.45],
      [0, -0.18],
      [0.5, -0.45],
      [0, 0.55],
    ],
    arc(0, 0, 0.78, 160, 520, 40).map(
      ([x, y]) => [x, y * 0.38] as [number, number],
    ), // flattened orbit ellipse
    star(4, 0.1, 0.04).map(([x, y]) => [x + 0.62, y + 0.62] as [number, number]),
  ],

  // The site's own unified mark — laurel arcs cradling a star
  laurel: [
    star(5, 0.3, 0.13),
    arc(0, -0.15, 0.62, 200, 320),
    arc(0, -0.05, 0.74, 205, 250),
    arc(0, -0.05, 0.74, 290, 335),
    ...Array.from({ length: 4 }, (_, i) => {
      const a = ((205 + i * 16) * Math.PI) / 180;
      const r = 0.62;
      return [
        [r * Math.cos(a), -0.15 + r * Math.sin(a)],
        [(r + 0.14) * Math.cos(a), -0.15 + (r + 0.14) * Math.sin(a)],
      ] as Polyline;
    }),
    ...Array.from({ length: 4 }, (_, i) => {
      const a = ((335 - i * 16) * Math.PI) / 180;
      const r = 0.62;
      return [
        [r * Math.cos(a), -0.15 + r * Math.sin(a)],
        [(r + 0.14) * Math.cos(a), -0.15 + (r + 0.14) * Math.sin(a)],
      ] as Polyline;
    }),
  ],
};

/** Total stroke length of a motif — used by the etch-in loading indicator. */
export function motifLength(motif: EmblemMotif): number {
  let len = 0;
  for (const line of EMBLEM_MOTIFS[motif]) {
    for (let i = 1; i < line.length; i++) {
      len += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    }
  }
  return len;
}
