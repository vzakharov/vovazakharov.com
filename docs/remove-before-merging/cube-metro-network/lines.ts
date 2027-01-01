// A sketch of which region borders carry a railway. Borders make a lattice: a crossing is (i, j), the i-th
// border from the west and the j-th from the north, and a line is a walk from crossing to crossing.
// The rolls here stand in for the game's own. Run to hand the lines to draw-lines.py:
//   node --import tsx <this> <from> <to>     towns, along both axes; JSON to stdout

import type { Named } from '@/kernel/shared/typings';

/** Regions a side of a town: 16 of 128 rooms make 10.24 km, one region of the maze's own. */
export const TOWN = 16;

export type Crossing = readonly [number, number];
export type Line = Named & { path: Crossing[] };

/** Dice of a name, each throw from 0 to 1. */
export function dice(name: string): () => number {
  let s = 2166136261;
  for (const c of name) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const from = (roll: () => number, least: number, most: number) => least + Math.floor(roll() * (most - least + 1));

/** From `a` to `b`, leaving and arriving along `axis`, the way across taken in up to three jogs. */
function stairs(a: Crossing, b: Crossing, axis: 0 | 1, roll: () => number): Crossing[] {
  const [long, wide] = [b[axis] - a[axis], b[1 - axis]! - a[1 - axis]!];
  const jogs = Math.min(3, Math.abs(wide), Math.max(1, Math.abs(long) - 1));
  const at = new Set<number>();
  while (at.size < jogs) at.add(Math.abs(long) < 2 ? 0 : from(roll, 1, Math.abs(long) - 1));
  const turns = [...at].sort((p, q) => p - q);
  const path: Crossing[] = [a];
  const go = (l: number, w: number) => path.push(axis === 0 ? [l, w] : [w, l]);
  turns.forEach((turn, n) => {
    const l = a[axis] + Math.sign(long) * turn;
    go(l, a[1 - axis]! + Math.round((wide * n) / jogs));
    go(l, a[1 - axis]! + Math.round((wide * (n + 1)) / jogs));
  });
  return [...path, b];
}

/** Where the lines between two towns cross their common side: rolled for the side, so both towns know it. */
export const gate = (axis: 0 | 1, tx: number, ty: number): Crossing => {
  const g = from(dice(`gate/${axis}/${tx}/${ty}`), 3, TOWN - 3);
  return axis === 0 ? [TOWN * tx, TOWN * ty + g] : [TOWN * tx + g, TOWN * ty];
};

/** A town's lines: two that pass through it to the next towns, one to three of its own, sometimes a ring. */
export function linesOf(tx: number, ty: number): Line[] {
  const roll = dice(`town/${tx}/${ty}`);
  const [x0, y0] = [TOWN * tx, TOWN * ty];
  const hub: Crossing = [x0 + from(roll, 6, 10), y0 + from(roll, 6, 10)];
  const lines: Line[] = [
    { name: `row ${ty}`, path: [...stairs(gate(0, tx, ty), hub, 0, roll), ...stairs(hub, gate(0, tx + 1, ty), 0, roll)] },
    { name: `column ${tx}`, path: [...stairs(gate(1, tx, ty), hub, 1, roll), ...stairs(hub, gate(1, tx, ty + 1), 1, roll)] },
  ];
  // A town's own lines miss the hub by a region or two, so that three lines meet at three places and not at one.
  const own = from(roll, 1, 3);
  for (let n = 0; n < own; n += 1) {
    const falls = n % 2 === 0;
    const off = from(roll, 1, 2) * (n === 2 ? -1 : 1);
    const [west, east] = [x0 + from(roll, 1, 4), x0 + TOWN - from(roll, 1, 4)];
    const [north, south] = [y0 + from(roll, 1, 4), y0 + TOWN - from(roll, 1, 4)];
    const via: Crossing = falls ? [hub[0] + off, hub[1] - off] : [hub[0] - off, hub[1] - off];
    const [a, b]: [Crossing, Crossing] = falls ? [[west, north], [east, south]] : [[west, south], [east, north]];
    const axis = roll() < 0.5 ? 0 : 1;
    lines.push({ name: `own ${tx}/${ty}/${n}`, path: [...stairs(a, via, axis, roll), ...stairs(via, b, axis, roll)] });
  }
  if (roll() < 0.3) {
    const r = from(roll, 3, 4);
    const [w, e, n, s] = [hub[0] - r, hub[0] + r, hub[1] - r, hub[1] + r];
    lines.push({ name: `ring ${tx}/${ty}`, path: [[w, n], [e, n], [e, s], [w, s], [w, n]] });
  }
  return lines;
}

/** The borders a path runs along: `0/i/j` from (i, j) eastward, `1/i/j` from it southward. */
export function bordersOf(path: Crossing[]): string[] {
  const out: string[] = [];
  for (let n = 1; n < path.length; n += 1) {
    const [[a, b], [c, d]] = [path[n - 1]!, path[n]!];
    for (let i = Math.min(a, c); i < Math.max(a, c); i += 1) out.push(`0/${i}/${b}`);
    for (let j = Math.min(b, d); j < Math.max(b, d); j += 1) out.push(`1/${a}/${j}`);
  }
  return out;
}

if (process.argv[1]?.endsWith('lines.ts')) {
  const [lo, hi] = process.argv.slice(2).map(Number) as [number, number];
  const lines: Line[] = [];
  for (let ty = lo; ty < hi; ty += 1) for (let tx = lo; tx < hi; tx += 1) lines.push(...linesOf(tx, ty));
  console.log(JSON.stringify(lines));
}
