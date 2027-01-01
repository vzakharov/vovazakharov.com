// A sketch of a network where a border carries one line at most and lines never cross: where two come to one
// corner, each turns away from the other. To draw: node --import tsx <this> <from> <to> [<farthest, 1>]
// gives the towns' lines as JSON. Every town is worked out from its own place alone.
import { bordersOf, dice, from, gate, TOWN, type Crossing, type Line } from './lines';

const STEP = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const [EAST, SOUTH, WEST, NORTH] = [0, 1, 2, 3] as const;
type Way = 0 | 1 | 2 | 3;
const WAYS = [EAST, SOUTH, WEST, NORTH] as const;
const keyOf = (x: number, y: number) => y * (TOWN + 1) + x;

/** One town being laid out, in its own corners, 0 to TOWN. */
class Town {
  readonly laid = new Set<string>();
  readonly met = new Set<number>();
  private readonly salt: number;
  constructor(salt: number) {
    this.salt = salt;
  }

  private border(x: number, y: number, way: Way): string {
    const [dx, dy] = STEP[way];
    return bordersOf([[x, y], [x + dx, y + dy]])[0]!;
  }

  /** The cheapest way on from `a`, leaving by `out` if told, until `isEnd`; `own` are corners the line has been to. */
  route(a: Crossing, out: Way | undefined, own: ReadonlySet<number>, isEnd: (x: number, y: number, way: Way) => boolean): Crossing[] | undefined {
    type At = { corner: Crossing; by: Way; toll: number; before?: At };
    const open: At[] = [];
    const done = new Set<number>();
    const push = (was: At | undefined, x: number, y: number, way: Way, cost: number) => {
      const [nx, ny] = [x + STEP[way][0], y + STEP[way][1]];
      if (nx < 0 || ny < 0 || nx > TOWN || ny > TOWN || this.laid.has(this.border(x, y, way)) || own.has(keyOf(nx, ny))) return;
      // A side of the town is only ever come to at a gate, which is an end.
      if ((nx % TOWN === 0 || ny % TOWN === 0) && !isEnd(nx, ny, way)) return;
      const grain = dice(`grain/${this.border(x, y, way)}/${this.salt}`)();
      open.push({ corner: [nx, ny], by: way, toll: cost + 1 + grain * 0.8, before: was });
    };
    for (const way of WAYS) if (out === undefined || way === out) push(undefined, a[0], a[1], way, 0);
    while (open.length) {
      const n = open.reduce((best, at, i) => (at.toll < open[best]!.toll ? i : best), 0);
      const at = open.splice(n, 1)[0]!;
      const state = keyOf(...at.corner) * 4 + at.by;
      if (done.has(state)) continue;
      done.add(state);
      if (isEnd(...at.corner, at.by)) {
        const path: Crossing[] = [];
        for (let back: At | undefined = at; back; back = back.before) path.unshift(back.corner);
        // A way that comes back on itself is no line.
        return new Set(path.map(([x, y]) => keyOf(x, y))).size === path.length ? [a, ...path] : undefined;
      }
      for (const way of WAYS) {
        const turns = way !== at.by;
        // At a corner another line has, this one turns away from it: straight on would cross.
        if ((way + 2) % 4 === at.by || (!turns && this.met.has(keyOf(...at.corner)))) continue;
        push(at, ...at.corner, way, at.toll + (turns ? 0.5 : 0));
      }
    }
    return undefined;
  }

  lay(path: Crossing[]): void {
    for (const border of bordersOf(path)) this.laid.add(border);
    for (const [x, y] of path) this.met.add(keyOf(x, y));
  }

  /** How many borders each corner inside is from a line, `own` counted as one. */
  far(own: Iterable<number> = []): Map<number, number> {
    const far = new Map<number, number>([...this.met, ...own].map((key) => [key, 0]));
    for (let ring = [...far.keys()], d = 1; ring.length; d += 1) {
      const next: number[] = [];
      for (const key of ring)
        for (const [dx, dy] of STEP) {
          const [x, y] = [(key % (TOWN + 1)) + dx, Math.floor(key / (TOWN + 1)) + dy];
          if (x < 1 || y < 1 || x >= TOWN || y >= TOWN || far.has(keyOf(x, y))) continue;
          far.set(keyOf(x, y), d);
          next.push(keyOf(x, y));
        }
      ring = next;
    }
    return far;
  }
}

/** A town's lines, laid until no corner is more than `farthest` borders from one or no more of any length fit. */
export function touchingIn(tx: number, ty: number, farthest = 1): Line[] {
  const roll = dice(`touching/${tx}/${ty}`);
  const town = new Town(roll());
  const lines: Line[] = [];
  const keep = (name: string, path: Crossing[]) => {
    town.lay(path);
    lines.push({ name: `${name} ${tx}/${ty}`, path: path.map(([x, y]) => [x + TOWN * tx, y + TOWN * ty] as const) });
  };
  const keysOf = (path: Crossing[]) => new Set(path.map(([x, y]) => keyOf(x, y)));

  const inside = ([x, y]: Crossing): Crossing => [x - TOWN * tx, y - TOWN * ty];
  const gates = { [WEST]: inside(gate(0, tx, ty)), [EAST]: inside(gate(0, tx + 1, ty)), [NORTH]: inside(gate(1, tx, ty)), [SOUTH]: inside(gate(1, tx, ty + 1)) };
  const hub: Crossing = [from(roll, 6, 10), from(roll, 6, 10)];
  const upright = roll() < 0.5 ? NORTH : SOUTH;
  // The two lines that go on into the next towns come to the hub from the sides and turn there, one each way.
  for (const [side, turn] of [[WEST, upright], [EAST, ((upright + 2) % 4) as Way]] as const) {
    const to = (corner: Crossing, way: Way) => (x: number, y: number, w: Way) => x === corner[0] && y === corner[1] && w === way;
    const ahead = ((side + 2) % 4) as Way;
    const into = town.route(gates[side], ahead, new Set(), to(hub, ahead));
    const on = into && town.route(hub, turn, keysOf(into), to(gates[turn], turn));
    if (on) keep(side === WEST ? 'west' : 'east', [...into, ...on.slice(1)]);
  }

  const corner = (key: number): Crossing => [key % (TOWN + 1), Math.floor(key / (TOWN + 1))];
  const pick = (keys: number[]) => keys[Math.floor(roll() * keys.length)]!;
  const isHome = (x: number, y: number) => town.met.has(keyOf(x, y));
  for (let missed = 0; missed < 40; ) {
    const far = town.far();
    const most = Math.max(...far.values());
    if (most <= farthest) break;
    // From a corner about as far from any line as there is, one way and then the other, never turning back on its heading.
    let path: Crossing[] = [corner(pick([...far].filter(([, d]) => d > farthest && d >= most - 1).map(([key]) => key)))];
    const angle = roll() * 2 * Math.PI;
    for (const sign of [1, -1]) {
      /** How much of the way to a corner is along the heading, 1 being all of it. */
      const ahead = ([x, y]: Crossing) => {
        const [dx, dy] = [x - path.at(-1)![0], y - path.at(-1)![1]];
        return (sign * (dx * Math.cos(angle) + dy * Math.sin(angle))) / Math.hypot(dx, dy);
      };
      for (let leg = 0; leg < 4; leg += 1) {
        const next = [...town.far(keysOf(path))].filter(([key, d]) => {
          const [x, y] = corner(key);
          const away = Math.abs(x - path.at(-1)![0]) + Math.abs(y - path.at(-1)![1]);
          return d >= 2 && away >= 3 && away <= 8 && ahead([x, y]) > 0.7;
        });
        if (!next.length) break;
        const goal = pick(next.filter(([, d]) => d === Math.max(...next.map(([, e]) => e))).map(([key]) => key));
        const on = town.route(path.at(-1)!, undefined, keysOf(path), (x, y) => keyOf(x, y) === goal);
        if (on) path = [...path, ...on.slice(1)];
      }
      // It ends at another line where one is near ahead, and in the open where none is.
      const home = town.route(path.at(-1)!, undefined, keysOf(path), isHome);
      if (home && home.length <= 5 && ahead(home.at(-1)!) > 0) path = [...path, ...home.slice(1)];
      path.reverse();
    }
    if (!isHome(...path[0]!) && !isHome(...path.at(-1)!)) {
      const home = town.route(path.at(-1)!, undefined, keysOf(path), isHome);
      path = home ? [...path, ...home.slice(1)] : [];
    }
    if (path.length < 7) missed += 1;
    else keep(`own ${lines.length}`, path);
  }
  return lines;
}

if (process.argv[1]?.endsWith('touching.ts')) {
  const [lo, hi, farthest] = process.argv.slice(2).map(Number) as [number, number, number?];
  const lines: Line[] = [];
  for (let ty = lo; ty < hi; ty += 1) for (let tx = lo; tx < hi; tx += 1) lines.push(...touchingIn(tx, ty, farthest));
  console.log(JSON.stringify(lines));
  const borders = lines.flatMap((line) => bordersOf(line.path));
  const towns = (hi - lo) ** 2;
  const lengths = lines.map((line) => bordersOf(line.path).length).sort((a, b) => a - b);
  console.error(towns, 'towns; lines a town', lines.length / towns, '; borders laid', (borders.length / towns / (2 * TOWN * TOWN)).toFixed(3),
    '; laid twice', borders.length - new Set(borders).size, '; borders a line, least, half, most', lengths[0], lengths[lengths.length >> 1], lengths.at(-1));
}
