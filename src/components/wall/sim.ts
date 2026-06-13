import * as THREE from "three";
import type { WallHonoree } from "@/lib/types";
import type { WallFilter } from "@/config/branches";
import { BRANCHES } from "@/config/branches";
import { cellToWorld, placements } from "@/lib/placement";

/**
 * WallSim — the brick layout/animation engine behind the instanced meshes.
 *
 * Holds per-brick state in flat typed arrays. Branch-toggle transitions tween
 * `transition.t` (GSAP owns the tween); tick() integrates per-brick positions
 * with hash-staggered easing so the wall reads as re-mortaring itself rather
 * than sliding as one rigid sheet.
 *
 * Views:
 *  - ALL: every brick at its permanent (brickRow, brickCol), fully lit.
 *  - branch: matching bricks re-pack into the centered pattern (creation order
 *    within the branch); non-matching bricks recede behind the wall plane and
 *    dim — a dark substrate the monument re-dresses itself in front of.
 */

const RECEDE_Z = -0.95;
const RECEDE_DIM = 0.14;
const STAGGER = 0.45; // fraction of the timeline spent staggering brick starts

function hash01(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const BRONZE_NEW = new THREE.Color("#cfa468");
const BRONZE_OLD = new THREE.Color("#75603f");
const BRICK_TONES = ["#6b5e50", "#74675b", "#5f5346", "#7c6f61"].map(
  (c) => new THREE.Color(c),
);

export class WallSim {
  honorees: WallHonoree[] = [];
  capacity: number;
  count = 0;

  // xyz per brick
  cur: Float32Array;
  from: Float32Array;
  to: Float32Array;
  // plaque/brick illumination factor (1 lit, ~0 receded)
  dimCur: Float32Array;
  dimFrom: Float32Array;
  dimTo: Float32Array;
  // per-brick transition stagger in [0, STAGGER)
  delay: Float32Array;
  // ceremony / entrance state
  seatScale: Float32Array; // 0 = not yet seated (invisible), 1 = seated
  seatZ: Float32Array; // extra z offset (ceremony slide-in, hover raise)
  hoverAmt: Float32Array; // smoothed hover raise 0..1
  // precomputed appearance
  brickColor: Float32Array; // rgb per brick
  plaqueColor: Float32Array; // rgb per brick (age-lerped bronze)
  pipColor: Float32Array; // rgb per brick (branch accent)

  filter: WallFilter = "ALL";
  transition = { t: 1 };
  transitionActive = false;
  /** Set true to force one full matrix rebuild (e.g. after adding a brick). */
  kick = true;
  hovered: number | null = null;
  /** Bumped whenever the honoree list changes. */
  version = 0;

  constructor(honorees: WallHonoree[], capacity?: number) {
    this.capacity = capacity ?? Math.max(1024, honorees.length + 256);
    const n = this.capacity;
    this.cur = new Float32Array(n * 3);
    this.from = new Float32Array(n * 3);
    this.to = new Float32Array(n * 3);
    this.dimCur = new Float32Array(n);
    this.dimFrom = new Float32Array(n);
    this.dimTo = new Float32Array(n);
    this.delay = new Float32Array(n);
    this.seatScale = new Float32Array(n);
    this.seatZ = new Float32Array(n);
    this.hoverAmt = new Float32Array(n);
    this.brickColor = new Float32Array(n * 3);
    this.plaqueColor = new Float32Array(n * 3);
    this.pipColor = new Float32Array(n * 3);
    for (const h of honorees) this.addHonoree(h, { seated: true });
  }

  addHonoree(h: WallHonoree, opts: { seated?: boolean } = {}): number {
    if (this.count >= this.capacity) {
      // Capacity is provisioned with generous headroom; clamp rather than crash.
      console.warn("WallSim capacity reached");
      return this.count - 1;
    }
    const i = this.count++;
    this.honorees.push(h);
    this.delay[i] = hash01(i * 7 + 1) * STAGGER;
    this.seatScale[i] = opts.seated ? 1 : 0;
    this.seatZ[i] = 0;

    // appearance
    const tone = BRICK_TONES[i % BRICK_TONES.length].clone();
    const v = 0.92 + hash01(i * 13 + 5) * 0.16;
    tone.multiplyScalar(v);
    const accent = new THREE.Color(BRANCHES[h.branch].accent);
    tone.lerp(accent, 0.05); // subtle branch tint readable in the ALL view
    this.brickColor.set([tone.r, tone.g, tone.b], i * 3);

    const ageMonths =
      (Date.now() - Date.parse(h.createdAt)) / (1000 * 60 * 60 * 24 * 30);
    const age = THREE.MathUtils.clamp(ageMonths / 24, 0, 1);
    const bronze = BRONZE_NEW.clone().lerp(BRONZE_OLD, age);
    this.plaqueColor.set([bronze.r, bronze.g, bronze.b], i * 3);
    this.pipColor.set([accent.r, accent.g, accent.b], i * 3);

    // place at current-filter target immediately
    const { pos, dim } = this.targetFor(i);
    this.cur.set(pos, i * 3);
    this.from.set(pos, i * 3);
    this.to.set(pos, i * 3);
    this.dimCur[i] = dim;
    this.dimFrom[i] = dim;
    this.dimTo[i] = dim;

    this.version++;
    this.kick = true;
    return i;
  }

  indexOf(id: string): number {
    return this.honorees.findIndex((h) => h.id === id);
  }

  /** Target position+dim for brick i under the current filter. */
  private targetFor(i: number): { pos: [number, number, number]; dim: number } {
    const h = this.honorees[i];
    if (this.filter === "ALL") {
      return { pos: cellToWorld(h.brickRow, h.brickCol), dim: 1 };
    }
    if (h.branch !== this.filter) {
      const [x, y] = cellToWorld(h.brickRow, h.brickCol);
      return { pos: [x, y, RECEDE_Z], dim: RECEDE_DIM };
    }
    // packed position: creation order within the branch
    let k = 0;
    for (let j = 0; j < i; j++) if (this.honorees[j].branch === this.filter) k++;
    const cells = placements(k + 1);
    return { pos: cellToWorld(cells[k].row, cells[k].col), dim: 1 };
  }

  /** Recompute all `to` targets for a new filter; GSAP then tweens transition.t. */
  beginTransition(filter: WallFilter) {
    this.filter = filter;
    // branch-packed indices computed in one pass (targetFor would be O(n²))
    let packed = 0;
    for (let i = 0; i < this.count; i++) {
      this.from.set(
        [this.cur[i * 3], this.cur[i * 3 + 1], this.cur[i * 3 + 2]],
        i * 3,
      );
      this.dimFrom[i] = this.dimCur[i];
      const h = this.honorees[i];
      if (filter === "ALL") {
        this.to.set(cellToWorld(h.brickRow, h.brickCol), i * 3);
        this.dimTo[i] = 1;
      } else if (h.branch !== filter) {
        const [x, y] = cellToWorld(h.brickRow, h.brickCol);
        this.to.set([x, y, RECEDE_Z], i * 3);
        this.dimTo[i] = RECEDE_DIM;
      } else {
        const cell = placements(packed + 1)[packed];
        this.to.set(cellToWorld(cell.row, cell.col), i * 3);
        this.dimTo[i] = 1;
        packed++;
      }
    }
    this.transition.t = 0;
    this.transitionActive = true;
  }

  /** Snap instantly to the current filter's layout (reduced motion). */
  snap() {
    this.beginTransition(this.filter);
    this.transition.t = 1;
    this.tick();
  }

  /**
   * Integrate one frame. Returns true when matrices need re-upload.
   * dt is used for hover smoothing only — transition.t is GSAP-owned.
   */
  tick(dt = 1 / 60): boolean {
    let dirty = this.kick;
    this.kick = false;

    if (this.transitionActive) {
      const t = this.transition.t;
      for (let i = 0; i < this.count; i++) {
        const lt = easeInOutCubic(
          THREE.MathUtils.clamp((t * (1 + STAGGER) - this.delay[i]) / 1, 0, 1),
        );
        for (let c = 0; c < 3; c++) {
          this.cur[i * 3 + c] =
            this.from[i * 3 + c] +
            (this.to[i * 3 + c] - this.from[i * 3 + c]) * lt;
        }
        this.dimCur[i] = this.dimFrom[i] + (this.dimTo[i] - this.dimFrom[i]) * lt;
      }
      if (t >= 1) this.transitionActive = false;
      dirty = true;
    }

    // hover raise smoothing (only touch bricks that are moving)
    for (let i = 0; i < this.count; i++) {
      const target = this.hovered === i ? 1 : 0;
      const a = this.hoverAmt[i];
      if (Math.abs(a - target) > 0.001) {
        this.hoverAmt[i] = THREE.MathUtils.damp(a, target, 12, dt);
        dirty = true;
      } else if (a !== target) {
        this.hoverAmt[i] = target;
        dirty = true;
      }
    }

    return dirty;
  }

  worldPos(i: number): [number, number, number] {
    return [this.cur[i * 3], this.cur[i * 3 + 1], this.cur[i * 3 + 2]];
  }

  /** Visible (lit, seated) — eligible for hover, click, and LOD text. */
  isInteractive(i: number): boolean {
    return this.dimCur[i] > 0.5 && this.seatScale[i] > 0.5;
  }

  /** Widest |x| of any lit brick — drives the wide-shot camera distance. */
  litExtent(): number {
    let m = 6;
    for (let i = 0; i < this.count; i++) {
      if (this.dimCur[i] > 0.5) m = Math.max(m, Math.abs(this.cur[i * 3]));
    }
    return m;
  }

  /**
   * Target bounds of the lit view (uses `to`, so consumers can lead the
   * transition). Never smaller than the emblem block. Drives the mortar slab.
   */
  litBounds(): { maxX: number; maxY: number } {
    let maxX = 4.2;
    let maxY = 4.6;
    for (let i = 0; i < this.count; i++) {
      if (this.dimTo[i] > 0.5) {
        const x = Math.abs(this.to[i * 3]) + 0.5;
        const y = this.to[i * 3 + 1] + 0.25;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    return { maxX, maxY };
  }
}
