/**
 * Deterministic brick placement.
 *
 * The wall is a grid of (row, col) cells centered on (0, 0), with a rectangular
 * block reserved for the emblem medallion. Bricks fill outward from the center
 * in expanding rings — 2 columns per ring sideways, 1 row upward, and at most
 * BASE_EXTRA_ROWS below the emblem (the wall rests on the plaza floor, so it
 * grows wide and tall, never down through the ground). Within a ring, cells
 * are mortared in clockwise from 12 o'clock, so the wall visibly grows around
 * the emblem.
 *
 * The SAME sequence is used in two places:
 *  - server-side at creation: global index -> permanent (brickRow, brickCol)
 *  - client-side in branch views: a branch's bricks re-pack into the centered
 *    pattern using their creation order within that branch
 *
 * Determinism is the contract: placementAt(i) must never change once shipped.
 */

/** Cells reserved for the emblem medallion (cols x rows, centered on origin). */
export const EMBLEM_COLS = 6;
export const EMBLEM_ROWS = 4;
/** Rows of base course allowed beneath the emblem before growth is clamped. */
export const BASE_EXTRA_ROWS = 2;

const HALF_C = EMBLEM_COLS / 2; // cols -3..2 reserved
const HALF_R = EMBLEM_ROWS / 2; // rows -2..1 reserved (row grows downward)

export function isEmblemCell(row: number, col: number): boolean {
  return row >= -HALF_R && row < HALF_R && col >= -HALF_C && col < HALF_C;
}

interface Rect {
  rowMin: number;
  rowMax: number;
  colMin: number;
  colMax: number;
}

function ringRect(r: number): Rect {
  return {
    rowMin: -HALF_R - r, // upward growth is unbounded
    rowMax: Math.min(HALF_R - 1 + r, HALF_R - 1 + BASE_EXTRA_ROWS),
    colMin: -HALF_C - 2 * r,
    colMax: HALF_C - 1 + 2 * r,
  };
}

const inRect = (row: number, col: number, q: Rect) =>
  row >= q.rowMin && row <= q.rowMax && col >= q.colMin && col <= q.colMax;

/** New cells of ring r, mortared in clockwise from 12 o'clock. Deterministic. */
function ringNewCells(r: number): { row: number; col: number }[] {
  const rect = ringRect(r);
  const prev = ringRect(r - 1);
  const cells: { row: number; col: number }[] = [];
  for (let row = rect.rowMin; row <= rect.rowMax; row++) {
    for (let col = rect.colMin; col <= rect.colMax; col++) {
      if (isEmblemCell(row, col)) continue;
      if (r > 0 && inRect(row, col, prev)) continue;
      cells.push({ row, col });
    }
  }
  // clockwise sweep starting at 12 o'clock (negative row = up)
  cells.sort((a, b) => {
    const angle = (c: { row: number; col: number }) => {
      const x = c.col + 0.5;
      const y = -(c.row + 0.5);
      const t = Math.atan2(x, y); // 0 at 12 o'clock, increasing clockwise
      return t < 0 ? t + Math.PI * 2 : t;
    };
    return angle(a) - angle(b);
  });
  return cells;
}

const cache: { row: number; col: number }[] = [];
let nextRing = 0;

/** Permanent placement for the i-th brick added to the wall (0-based). */
export function placementAt(index: number): { row: number; col: number } {
  while (cache.length <= index) {
    cache.push(...ringNewCells(nextRing));
    nextRing++;
  }
  return cache[index];
}

/** First `count` placements — used client-side to re-pack a branch view. */
export function placements(count: number): { row: number; col: number }[] {
  if (count > 0) placementAt(count - 1);
  return cache.slice(0, count);
}

/* ---------- Wall geometry shared by the 3D scene ---------- */

export const BRICK_W = 1.0; // world units
export const BRICK_H = 0.5;
export const BRICK_D = 0.45;
export const MORTAR = 0.06;

const UNIT_W = BRICK_W + MORTAR;
const UNIT_H = BRICK_H + MORTAR;

/**
 * Vertical lift so the bottom base-course row sits just above the plaza floor
 * (y = 0): bottom row is HALF_R - 1 + BASE_EXTRA_ROWS = 3.
 */
export const WALL_LIFT = (HALF_R - 1 + BASE_EXTRA_ROWS + 0.5) * UNIT_H + BRICK_H / 2 + 0.03;

/** Center of the emblem block in world space. */
export const EMBLEM_CENTER_Y = -((-HALF_R + HALF_R - 1) / 2 + 0.5) * UNIT_H + WALL_LIFT;

/** Grid cell -> world position on the wall plane (wall faces +Z). */
export function cellToWorld(row: number, col: number): [number, number, number] {
  const x = (col + 0.5) * UNIT_W;
  const y = -(row + 0.5) * UNIT_H + WALL_LIFT;
  return [x, y, 0];
}
