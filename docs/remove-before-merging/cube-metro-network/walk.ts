// How long players take out of floor 20's regions. Run from the repository's root, several seeds at once:
//   node --import tsx <this> ways <seed> <seconds> [cells a side, 16]    four kinds of player out of one size of region
//   node --import tsx <this> sizes <seed> <seconds> <pull> <cells,…>     the one who keeps a heading, out of several
// A line of JSON a start goes to stdout; `sum.py` sums them up.
import { afresh, isSameRegion, seeded, SIDE } from './floor';
import { explore, forgets, shortest, type Walked } from './players';

const [mode, seed, seconds, ...rest] = process.argv.slice(2);
const roll = seeded(Number(seed));
const CAP = mode === 'ways' ? 120_000 : 60_000;
const sizes = (mode === 'ways' ? (rest[0] ?? '16') : (rest[1] ?? '4,8')).split(',').map(Number);

/** What a walk had come to when it first left each size of region, by cells a side. */
function exits(from: number, pull: number, head: readonly [number, number]): Record<number, Walked> {
  const out: Record<number, Walked> = {};
  let left = sizes;
  for (const at of explore(from, pull, head)) {
    left = left.filter((k) => {
      const isIn = isSameRegion(at.here, from, k);
      if (!isIn) out[k] = { ...at };
      return isIn;
    });
    if (left.length === 0 || at.trodden >= CAP) break;
  }
  return out;
}

const until = Date.now() + Number(seconds) * 1000;
while (Date.now() < until) {
  const [x, y] = [Math.floor(roll() * SIDE), Math.floor(roll() * SIDE)];
  const from = y * SIDE + x;
  const angle = roll() * 2 * Math.PI;
  const head = [Math.cos(angle), Math.sin(angle)] as const;
  afresh();
  if (mode === 'sizes') {
    console.log(JSON.stringify({ heads: exits(from, Number(rest[0]), head) }));
    continue;
  }
  const k = sizes[0]!;
  const knows = shortest(from, k);
  const [heads, wanders] = [exits(from, 0.7, head), exits(from, 0, head)];
  const hand = forgets(from, k, true, CAP, roll);
  const blind = forgets(from, k, false, CAP, roll);
  console.log(JSON.stringify({ knows, heads, wanders, hand, blind }));
}
