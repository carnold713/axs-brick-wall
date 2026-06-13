import * as THREE from "three";

/**
 * Procedural PBR detail textures, generated once per session from seeded
 * noise. CDN-free and deterministic: albedo grain, normal maps derived from
 * height fields, and roughness variation for bricks, mortar, paving, and
 * brushed bronze. Generated at 512² (1024² for the floor) in ~100ms total.
 */

function mulberry(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Tileable value noise on a wrapping lattice. */
function valueNoise(size: number, cells: number, rng: () => number): Float32Array {
  const grid = new Float32Array(cells * cells);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const out = new Float32Array(size * size);
  const scale = cells / size;
  for (let y = 0; y < size; y++) {
    const gy = y * scale;
    const y0 = Math.floor(gy) % cells;
    const y1 = (y0 + 1) % cells;
    const ty = smooth(gy - Math.floor(gy));
    for (let x = 0; x < size; x++) {
      const gx = x * scale;
      const x0 = Math.floor(gx) % cells;
      const x1 = (x0 + 1) % cells;
      const tx = smooth(gx - Math.floor(gx));
      const a = grid[y0 * cells + x0];
      const b = grid[y0 * cells + x1];
      const c = grid[y1 * cells + x0];
      const d = grid[y1 * cells + x1];
      out[y * size + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
  }
  return out;
}

/** Fractal brownian motion: layered tileable value noise, normalized 0..1. */
function fbm(size: number, baseCells: number, octaves: number, seed: number, gain = 0.5): Float32Array {
  const out = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const layer = valueNoise(size, Math.min(baseCells << o, size), mulberry(seed + o * 101));
    for (let i = 0; i < out.length; i++) out[i] += layer[i] * amp;
    total += amp;
    amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

function toCanvas(size: number, fill: (data: Uint8ClampedArray) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  fill(img.data);
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeTexture(canvas: HTMLCanvasElement, srgb = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Tangent-space normal map from a wrapping height field. */
function normalFromHeight(size: number, height: Float32Array, strength: number): THREE.CanvasTexture {
  const canvas = toCanvas(size, (d) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const xm = (x - 1 + size) % size, xp = (x + 1) % size;
        const ym = (y - 1 + size) % size, yp = (y + 1) % size;
        const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
        const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const i = (y * size + x) * 4;
        d[i] = (-dx * inv * 0.5 + 0.5) * 255;
        d[i + 1] = (dy * inv * 0.5 + 0.5) * 255; // +Y (OpenGL convention)
        d[i + 2] = inv * 255;
        d[i + 3] = 255;
      }
    }
  });
  return makeTexture(canvas);
}

function grayMap(size: number, field: Float32Array, lo: number, hi: number, srgb = false): THREE.CanvasTexture {
  const canvas = toCanvas(size, (d) => {
    for (let i = 0; i < field.length; i++) {
      const v = (lo + (hi - lo) * field[i]) * 255;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
      d[i * 4 + 3] = 255;
    }
  });
  return makeTexture(canvas, srgb);
}

export interface PBRMaps {
  map?: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

/** Weathered clay/stone grain for brick faces (albedo modulates instance color). */
export function brickMaps(seed = 11): PBRMaps {
  const S = 512;
  const h = fbm(S, 6, 5, seed);
  const pits = fbm(S, 48, 2, seed + 7);
  for (let i = 0; i < h.length; i++) {
    // occasional pitting in the fired surface
    const p = pits[i] < 0.32 ? (0.32 - pits[i]) * 1.6 : 0;
    h[i] = h[i] * 0.85 - p;
  }
  return {
    map: grayMap(S, h, 0.6, 1.0, true),
    normalMap: normalFromHeight(S, h, 3.0),
    roughnessMap: grayMap(S, h, 0.82, 1.0),
  };
}

/** Coarse sandy mortar for the backing wall and joints. */
export function mortarMaps(seed = 23): PBRMaps {
  const S = 512;
  const h = fbm(S, 10, 5, seed, 0.6);
  return {
    map: grayMap(S, h, 0.8, 1.0, true),
    normalMap: normalFromHeight(S, h, 3.0),
    roughnessMap: grayMap(S, h, 0.9, 1.0),
  };
}

/** Large stone paving for the plaza floor: tile grid + grooves + grain. */
export function pavingMaps(seed = 41): PBRMaps {
  const S = 1024;
  const TILES = 8; // tiles per texture repeat
  const rng = mulberry(seed);
  const tileTone = new Float32Array(TILES * TILES);
  for (let i = 0; i < tileTone.length; i++) tileTone[i] = 0.75 + rng() * 0.25;
  const grain = fbm(S, 12, 5, seed + 3);

  const height = new Float32Array(S * S);
  const albedo = new Float32Array(S * S);
  const tilePx = S / TILES;
  const groove = 5; // px half-width of the joint
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const tx = Math.floor(x / tilePx), ty = Math.floor(y / tilePx);
      const lx = x % tilePx, ly = y % tilePx;
      const edge = Math.min(lx, tilePx - 1 - lx, ly, tilePx - 1 - ly);
      const joint = Math.max(0, 1 - edge / groove); // 1 in the groove
      const i = y * S + x;
      height[i] = grain[i] * 0.5 - joint * 1.4;
      albedo[i] = (tileTone[ty * TILES + tx] - joint * 0.35) * (0.82 + grain[i] * 0.3);
    }
  }
  const albedoClamped = albedo.map((v) => Math.min(Math.max(v, 0), 1)) as Float32Array;
  return {
    map: grayMap(S, albedoClamped, 0.16, 0.52, true),
    normalMap: normalFromHeight(S, height, 3.4),
    roughnessMap: grayMap(S, albedoClamped, 0.97, 0.78),
  };
}

/** Fine horizontal brushing for the bronze plaques and medallion. */
export function brushedBronzeMaps(seed = 67): PBRMaps {
  const S = 256;
  const h = new Float32Array(S * S);
  // anisotropic streaks: rows of 1-D noise stretched horizontally
  const rows = fbm(S, 64, 3, seed, 0.55);
  const fine = fbm(S, 128, 2, seed + 5);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      h[y * S + x] = rows[y * S + ((x * 7) % S)] * 0.25 + fine[y * S + x] * 0.08 + rows[y * S] * 0.67;
    }
  }
  return { normalMap: normalFromHeight(S, h, 1.1) };
}
