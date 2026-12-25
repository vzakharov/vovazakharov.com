import {
  type Aim,
  FOUR_WAYS,
  isVast,
  type KindId,
  type Lead,
  NOTHING,
  YOU,
} from '../../../design';
import { flood, isNextFor, progressOf } from '../../law';
import {
  AT,
  cellAt,
  cellBeside,
  cellOf,
  columnOf,
  countOf,
  type Game,
  gapAcross,
  gapAlong,
  isOpen,
  isPlayerIn,
  kindOf,
  MOST_CELLS,
  OFF,
  placeOf,
  PLAYER,
  rowOf,
  STATUS,
  tileAt,
  whole,
  type World,
} from '../../world';
import { heapWorth } from './stack';

/** How far what cannot be got to is, on a board that is seen whole, and on one that is not. */
const FAR = 99;
const FAR_ON_VAST = 999;

const farIn = (game: Game): number => (isVast(game) ? FAR_ON_VAST : FAR);

/** How many steps each cell is from the player, written anew by every look that reads it. */
const steps = new Int16Array(MOST_CELLS);
const queue = new Int16Array(MOST_CELLS);

/** Counts the steps from the player to every cell they can get to, into `steps`. */
function pace(game: Game, world: World): void {
  const far = farIn(game);
  steps.fill(far);
  const from = cellOf(game, world, PLAYER);
  if (from === OFF) return;
  steps[from] = 0;
  queue[0] = from;
  let last = 1;
  for (let head = 0; head < last; head += 1) {
    const cell = queue[head] ?? 0;
    const next = (steps[cell] ?? far) + 1;
    for (const [dx, dy] of FOUR_WAYS) {
      const beside = cellBeside(game, cell, dx, dy);
      if (beside === OFF || (steps[beside] ?? 0) <= next) continue;
      // What is shut still has a distance: that of stopping in front of it.
      steps[beside] = next;
      if (!isOpen(game, world, YOU, beside)) continue;
      queue[last] = beside;
      last += 1;
    }
  }
}

/** Calls `see` with the place of everything of `kind`, a body or a tile. */
function eachOf(
  game: Game,
  world: World,
  kind: KindId,
  see: (x: number, y: number, cell: number) => void,
): void {
  if (countOf(world, kind) === 0) return;
  if (game.tiles[kind] === null) {
    const { aim } = game.design;
    const isOrdered = aim.want === 'order' && aim.of === kind;
    for (let body = 0; body < whole(world, AT.bodies); body += 1) {
      if (kindOf(world, body) !== kind) continue;
      // Of an order, only the one that is next is worth going to.
      if (isOrdered && !isNextFor(game, world, PLAYER, body)) continue;
      const [x, y] = placeOf(world, body);
      see(x, y, cellAt(game, x, y));
    }
    return;
  }
  for (let cell = 0; cell < game.cells; cell += 1) {
    if (tileAt(world, cell) !== kind) continue;
    see(columnOf(game, cell) + 0.5, rowOf(game, cell) + 0.5, cell);
  }
}

/** How far one of a kind is from its fellows' middle, on the whole. */
function spread(game: Game, world: World, kind: KindId): number {
  let [sx, sy, count] = [0, 0, 0];
  eachOf(game, world, kind, (x, y) => {
    sx += x;
    sy += y;
    count += 1;
  });
  if (count < 2) return farIn(game);
  let far = 0;
  eachOf(game, world, kind, (x, y) => {
    far += Math.abs(x - sx / count) + Math.abs(y - sy / count);
  });
  return far / count;
}

/** How near the nearest two of a lead's kinds are, in cells; `farIn` of the board where there are none. */
function gapOf(game: Game, world: World, { a, b }: Lead): number {
  if (a === b) return spread(game, world, a);
  const far = farIn(game);
  let least = far;
  if (a === YOU) {
    if (!isPlayerIn(world)) return far;
    const isWalled = game.design.board.plan !== 'open';
    if (isWalled) pace(game, world);
    const [px, py] = placeOf(world, PLAYER);
    eachOf(game, world, b, (x, y, cell) => {
      const dx = Math.abs(gapAcross(game, px, x));
      const dy = Math.abs(gapAlong(game, py, y));
      const straight = Math.max(dx, dy) + 0.4 * Math.min(dx, dy);
      const walked = isWalled && cell !== OFF ? (steps[cell] ?? far) - 1 : 0;
      least = Math.min(least, Math.max(straight, walked));
    });
    return least;
  }
  eachOf(game, world, a, (ax, ay) => {
    eachOf(game, world, b, (x, y) => {
      const dx = Math.abs(gapAcross(game, ax, x));
      const dy = Math.abs(gapAlong(game, ay, y));
      least = Math.min(least, dx + dy);
    });
  });
  return least;
}

/** The fewest free cells yet to be laid for a way from a `from` to a `to`. */
function unlaid(
  game: Game,
  world: World,
  { from, to, by }: Extract<Aim, { want: 'joined' }>,
): number {
  const cost = new Int16Array(game.cells).fill(FAR);
  const now: number[] = [];
  let later: number[] = [];
  for (let cell = 0; cell < game.cells; cell += 1) {
    if (tileAt(world, cell) !== to) continue;
    cost[cell] = 0;
    now.push(cell);
  }
  for (let laid = 0; laid < FAR && now.length > 0; laid += 1) {
    for (let cell = now.pop(); cell !== undefined; cell = now.pop()) {
      for (const [dx, dy] of FOUR_WAYS) {
        const next = cellBeside(game, cell, dx, dy);
        if (next === OFF) continue;
        const tile = tileAt(world, next);
        if (tile === from) return laid;
        const isLaid = tile === by || tile === to;
        if (!isLaid && tile !== NOTHING) continue;
        const total = laid + Number(!isLaid);
        if ((cost[next] ?? 0) <= total) continue;
        cost[next] = total;
        (isLaid ? now : later).push(next);
      }
    }
    now.push(...later);
    later = [];
  }
  return FAR;
}

/** How far along an aim is that `progressOf` sees only once it is met, from 0 to 1. */
function promise(game: Game, world: World): number {
  const { aim } = game.design;
  if (aim.want === 'joined') return 1 - unlaid(game, world, aim) / FAR;
  if (aim.want === 'together') {
    return 1 - Math.min(1, spread(game, world, aim.of) / game.wide);
  }
  if (aim.want === 'apart') {
    const middle = game.wide / 2;
    let [astray, count] = [0, 0];
    eachOf(game, world, aim.left, (x) => {
      astray += Math.max(0, x - middle);
      count += 1;
    });
    eachOf(game, world, aim.right, (x) => {
      astray += Math.max(0, middle - x);
      count += 1;
    });
    return count === 0 ? 0 : 1 - astray / count / middle;
  }
  if (aim.want !== 'penned') return 0;
  const most = 60;
  let [room, count] = [0, 0];
  eachOf(game, world, aim.of, (_x, _y, cell) => {
    const seen = new Uint8Array(game.cells);
    const isIn = (one: number) => isOpen(game, world, aim.of, one);
    room += Math.min(most, flood(game, cell, seen, isIn, most));
    count += 1;
  });
  return count === 0 ? 0 : 1 - room / count / most;
}

/** What each thing is worth beside the others, to whoever weighs one way of going on against another. */
const WORTH = {
  end: 2000,
  life: 260,
  progress: 420,
  promise: 160,
  score: 0.06,
  lead: 32,
};

/** How near a danger is before it counts, in cells. */
const DREAD = 4;

/**
 * How well the round is going for the player: what one who looks ahead looks
 * for, `from` being the world they look ahead from. It knows of the game only
 * what the design says of it.
 */
export function worthOf(game: Game, world: World, from = world): number {
  const status = whole(world, AT.status);
  const tick = whole(world, AT.tick);
  const lives = whole(world, AT.lives) * WORTH.life;
  const progress = progressOf(game, world) * WORTH.progress;
  if (status === STATUS.won) return WORTH.end + lives - tick * 0.2;
  if (status === STATUS.lost) return progress - WORTH.end + tick * 0.2;
  let worth =
    lives +
    progress +
    promise(game, world) * WORTH.promise +
    whole(world, AT.score) * WORTH.score +
    heapWorth(game, world, whole(from, AT.tick));
  for (const lead of game.design.leads) {
    const gap = gapOf(game, world, lead);
    if (gap >= farIn(game)) continue;
    const near = lead.bond > 0 ? 4 / (4 + gap) : Math.max(0, 1 - gap / DREAD);
    worth += lead.bond * WORTH.lead * near;
  }
  return worth;
}
