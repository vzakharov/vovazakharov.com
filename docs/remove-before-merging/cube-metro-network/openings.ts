// How many ways out a region has, and how many lead to the three it shares a block with.
//   node --import tsx <this> <seed> <seconds> <cells a side>
import { afresh, cellOf, isSameRegion, seeded, SIDE, wallOf } from './floor';

const [seed, seconds, k] = process.argv.slice(2).map(Number) as [number, number, number];
const roll = seeded(seed);
const until = Date.now() + seconds * 1000;
while (Date.now() < until) {
  afresh();
  const from = Math.floor(roll() * SIDE) * SIDE + Math.floor(roll() * SIDE);
  const seen = new Set([from]);
  const ways = { rooms: 0, border: 0, passages: 0, doors: 0, toBlock: 0 };
  // A for-of over a set visits what is added to it meanwhile.
  for (const room of seen) {
    ways.rooms += 1;
    const [x, y] = [room % SIDE, Math.floor(room / SIDE)];
    const sides = [
      [x + 1 < SIDE, room + 1, () => wallOf(x, y, 'east')],
      [x > 0, room - 1, () => wallOf(x - 1, y, 'east')],
      [y + 1 < SIDE, room + SIDE, () => wallOf(x, y, 'south')],
      [y > 0, room - SIDE, () => wallOf(x, y - 1, 'south')],
    ] as const;
    for (const [isOn, on, wall] of sides) {
      if (!isOn) continue;
      if (isSameRegion(on, from, k)) { seen.add(on); continue; }
      ways.border += 1;
      const kind = wall();
      if (kind === 0) continue;
      ways[kind === 2 ? 'doors' : 'passages'] += 1;
      if (isSameRegion(on, from, 2 * k)) ways.toBlock += 1;
    }
  }
  console.log(JSON.stringify({ cell: cellOf(from), ...ways }));
}
