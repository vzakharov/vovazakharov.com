// A sketch of what stations are called. To list a town's: node --import tsx <this> <tx> <ty>; JSON to stdout.
// A station's own word is two syllables of Dahnencode, from the place of its corner among 4 million near ones, a
// sixteenth of the floor. What follows the word tells what the station is where that is worth telling.
import { encode } from 'dahnencode';

import { dice, TOWN, type Crossing } from './lines';
import { touchingIn } from './touching';

/** What a station may be when it is nothing in particular: none of it is to be found on the floor. */
const PLAIN = ['Road', 'Street', 'Park', 'Hill', 'Lane', 'Square', 'Bridge', 'Fields', 'Green', 'Common', 'Yard', 'Wharf', 'Court', 'Wood'] as const;

/** A corner's place along the curve that fills the floor square by square, so that near corners have near numbers. */
function along([x, y]: Crossing): number {
  let n = 0;
  for (let bit = 0; bit < 13; bit += 1) n += (((x >> bit) & 1) + 2 * ((y >> bit) & 1)) * 4 ** bit;
  return n;
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** How many words of two whole syllables there are. */
const WORDS = 2000 ** 2;

/** One whole syllable of `n` under 2,000: the last of a longer word, since a short one may come out a bare letter. */
const syllable = (n: number) => encode(2000 + n).slice(-3);

/** A corner's own word. Near numbers are spread far apart, or a town would have to tell Qaqqid from Qaqqip. */
function wordOf(at: Crossing): string {
  const n = Number((BigInt(along(at)) * 1_234_567n) % BigInt(WORDS));
  return capital(syllable(Math.floor(n / 2000)) + syllable(n % 2000));
}

export function stationAt(at: Crossing, is?: 'Central' | 'Gate' | 'End'): string {
  const roll = dice(`station/${at.join('/')}`);
  return `${wordOf(at)} ${is ?? PLAIN[Math.floor(roll() * PLAIN.length)]}`;
}

/** A town's stations: every corner two of its lines share, and every end of a line. */
export function stationsIn(tx: number, ty: number) {
  const lines = touchingIn(tx, ty);
  const at = new Map<string, { at: Crossing; lines: number; ends: number }>();
  for (const { path } of lines)
    path.forEach((corner, n) => {
      const key = corner.join('/');
      const known = at.get(key) ?? { at: corner, lines: 0, ends: 0 };
      at.set(key, { ...known, lines: known.lines + 1, ends: known.ends + (n === 0 || n === path.length - 1 ? 1 : 0) });
    });
  // The hub is the corner the two lines that go on share.
  const [west, east] = lines.map(({ path }) => path.map((corner) => corner.join('/')));
  const hub = west?.find((corner) => east?.includes(corner));
  return [...at]
    .filter(([, { lines: n, ends }]) => n > 1 || ends > 0)
    .map(([key, { at: corner, lines: n, ends }]) => {
      const isGate = corner[0] % TOWN === 0 || corner[1] % TOWN === 0;
      const is = key === hub ? 'Central' : isGate ? 'Gate' : n === 1 && ends ? 'End' : undefined;
      return { at: corner, name: stationAt(corner, is), lines: n };
    });
}

if (process.argv[1]?.endsWith('names.ts')) {
  const [tx, ty] = process.argv.slice(2).map(Number) as [number, number];
  const towns = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [tx + dx, ty + dy] as const));
  // A gate is a station of both the towns it joins.
  const stations = new Map(towns.flatMap(([x, y]) => stationsIn(x, y)).map((station) => [station.at.join('/'), station]));
  console.log(JSON.stringify({ lines: towns.flatMap(([x, y]) => touchingIn(x, y)), stations: [...stations.values()] }));
}
