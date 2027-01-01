// How long a player who keeps a heading takes to come to a border with a railway, and to get through one,
// by which borders carry one. Run from the repository's root, several seeds at once:
//   node --import tsx <this> <seed> <seconds>
// A line of JSON a start goes to stdout: { <scheme>: [steps to touch, steps to cross] }, null past CAP.
// `… <this> sum <file>…` sums them up.
import { readFileSync } from 'node:fs';
import { afresh, cellOf, nexts, seeded, SIDE } from './floor';
import { bordersOf, dice, linesOf, TOWN, type Line } from './lines';
import { explore } from './players';
import { touchingIn } from './touching';

const CAP = 25_000;
/** Whether a network of towns lays a line along a border, read from that border's own town alone. */
function laidBy(linesIn: (tx: number, ty: number) => Line[]): (border: string) => boolean {
  const towns = new Map<string, Set<string>>();
  return (border) => {
    const [, i, j] = border.split('/').map(Number) as [number, number, number];
    const [tx, ty] = [Math.floor(i / TOWN), Math.floor(j / TOWN)];
    let laid = towns.get(`${tx}/${ty}`);
    if (!laid) towns.set(`${tx}/${ty}`, (laid = new Set(linesIn(tx, ty).flatMap((line) => bordersOf(line.path)))));
    return laid.has(border);
  };
}
const isInTown = laidBy(linesOf);
/** Cells a side of a region, and which of its borders carry a railway. */
const SCHEMES: Record<string, [number, (border: string) => boolean]> = {
  'every border, 64 rooms': [4, () => true],
  'half the borders, 64 rooms': [4, (border) => dice(`half/${border}`)() < 0.5],
  'towns, 64 rooms': [4, isInTown],
  'every border, 128 rooms': [8, () => true],
  'towns, 128 rooms': [8, isInTown],
  'touching, 64 rooms': [4, laidBy(touchingIn)],
};

/** Whether a railway runs between two neighbouring rooms. */
function isParted(a: number, b: number, k: number, isLaid: (border: string) => boolean): boolean {
  const [[ax, ay], [bx, by]] = [a, b].map((room) => cellOf(room).map((c) => Math.floor(c / k)) as [number, number]) as [[number, number], [number, number]];
  return (ax !== bx && isLaid(`1/${Math.max(ax, bx)}/${ay}`)) || (ay !== by && isLaid(`0/${ax}/${Math.max(ay, by)}`));
}

const [first, ...rest] = process.argv.slice(2);
if (first === 'sum') {
  const rows = rest.flatMap((file) => readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line) as Record<string, (number | null)[]>));
  console.log(rows.length, 'starts; minutes running, 25/50/75% there by');
  for (const scheme of Object.keys(SCHEMES))
    console.log(scheme.padEnd(28), ...['touch', 'cross'].map((what, n) => {
      const all = rows.map((row) => row[scheme]![n] ?? Infinity).sort((a, b) => a - b);
      return `${what}: ${[0.25, 0.5, 0.75].map((p) => (all[Math.floor(p * all.length)]! / 0.7 / 60).toFixed(0)).join(' / ')}  `;
    }));
} else {
  const roll = seeded(Number(first));
  const until = Date.now() + Number(rest[0]) * 1000;
  while (Date.now() < until) {
    const start = Math.floor(roll() * SIDE) * SIDE + Math.floor(roll() * SIDE);
    const angle = roll() * 2 * Math.PI;
    afresh();
    const entered = new Set([start]);
    const found: Record<string, (number | null)[]> = Object.fromEntries(Object.keys(SCHEMES).map((name) => [name, [null, null]]));
    for (const { here, trodden: steps } of explore(start, 0.7, [Math.cos(angle), Math.sin(angle)])) {
      if (steps >= CAP) break;
      const came = nexts(here).find((room) => entered.has(room))!;
      entered.add(here);
      let left = 0;
      for (const [name, [k, isLaid]] of Object.entries(SCHEMES)) {
        const at = found[name]!;
        at[0] ??= [here - 1, here + 1, here - SIDE, here + SIDE].some((room) => isParted(here, room, k, isLaid)) ? steps : null;
        at[1] ??= isParted(came, here, k, isLaid) ? steps : null;
        left += at[1] === null ? 1 : 0;
      }
      if (left === 0) break;
    }
    console.log(JSON.stringify(found));
  }
}
