import { type Drive, type KindId, lapsOf } from '../../../design';
import {
  AT,
  cellBeside,
  cellOf,
  columnOf,
  countOf,
  type Game,
  gapAcross,
  gapAlong,
  GOT,
  HUE,
  isShut,
  kindOf,
  mark,
  nearest,
  nearestTile,
  NO_WAY,
  NOBODY,
  OFF,
  onward,
  PLAYER,
  real,
  rowOf,
  setMark,
  stepsTo,
  tileAt,
  towards,
  WAY,
  whole,
  type World,
  X,
  Y,
} from '../../world';

/** Whether bodies of `kind` go for what the player goes for. */
export const isVying = ({ bodies }: Game, kind: KindId): boolean =>
  bodies[kind]?.drive.do === 'vie';

/** Whether `body` is one of the order that the aim is. */
const isOrdered = (
  { design: { aim } }: Game,
  world: World,
  body: number,
): boolean =>
  aim.want === 'order' && body !== NOBODY && kindOf(world, body) === aim.of;

/** Which of an order's bodies is next for whoever has come to `got` of them. */
export function turnOf({ design: { aim, kinds } }: Game, got: number): number {
  const many = aim.want === 'order' ? (kinds[aim.of]?.stock.count ?? 1) : 1;
  return got % many;
}

/** Whether `other`, one of an order, is the one that is next for `body`. */
export const isNextFor = (
  game: Game,
  world: World,
  body: number,
  other: number,
): boolean => {
  const got = body === PLAYER ? whole(world, AT.next) : mark(world, body, GOT);
  return mark(world, other, HUE) === turnOf(game, got);
};

/**
 * Whether an order is a course, of which nothing but what is next is there at
 * all: one gone through round after round, or that somebody vies for.
 */
function isCourse(game: Game): boolean {
  const { aim, kinds } = game.design;
  if (aim.want !== 'order') return false;
  return (
    turnOf(game, aim.count - 1) < aim.count - 1 ||
    kinds.some((_, kind) => isVying(game, kind))
  );
}

/** Whether `other` is on the course, and so as good as new for whoever comes next. */
export const isOnCourse = (game: Game, world: World, other: number): boolean =>
  isOrdered(game, world, other) && isCourse(game);

/** Whether `other` is on the course, but not what is next for `body`. */
export const isPassedBy = (
  game: Game,
  world: World,
  body: number,
  other: number,
): boolean =>
  isOnCourse(game, world, other) && !isNextFor(game, world, body, other);

/** Counts for `body`, who vies, one more of what the aim is about. */
export const credit = (world: World, body: number): void => {
  setMark(world, body, GOT, mark(world, body, GOT) + 1);
};

/** How much of the aim is enough for one who vies: more than half of what there is once. */
function goalOf(game: Game, world: World): number {
  const { aim } = game.design;
  return 'count' in aim ? aim.count : Math.floor(whole(world, AT.free) / 2) + 1;
}

/** Whoever vies with the player, and what each has come to. */
const vyingIn = (
  game: Game,
  world: World,
): Array<{ body: number; got: number }> =>
  Array.from({ length: whole(world, AT.bodies) }, (_, body) => body)
    .filter((body) => isVying(game, kindOf(world, body)))
    .map((body) => ({ body, got: mark(world, body, GOT) }));

/** The body of `kind` that `body` is after: the next of an order, or the nearest of all. */
function wantedBy(
  game: Game,
  world: World,
  body: number,
  kind: KindId,
): number {
  if (game.design.aim.want !== 'order') return nearest(game, world, body, kind);
  for (let other = 0; other < whole(world, AT.bodies); other += 1) {
    if (kindOf(world, other) !== kind) continue;
    if (isNextFor(game, world, body, other)) return other;
  }
  return NOBODY;
}

/** The tile of `kind` that `body` is after: the nearest there was as it chose, for as long as it lies there. */
function tileFor(game: Game, world: World, body: number, kind: KindId): number {
  const chosen = mark(world, body, WAY) - 1;
  if (chosen !== OFF && tileAt(world, chosen) === kind) return chosen;
  const cell = nearestTile(game, world, cellOf(game, world, body), kind);
  setMark(world, body, WAY, cell + 1);
  return cell;
}

/** How many steps `body` is from what is next for it on a course. */
function stepsLeft(game: Game, world: World, body: number): number {
  const { aim } = game.design;
  if (aim.want !== 'order') return 0;
  const next = wantedBy(game, world, body, aim.of);
  const [from, to] = [
    cellOf(game, world, body),
    next === NOBODY ? OFF : cellOf(game, world, next),
  ];
  if (from === OFF || to === OFF) return NO_WAY;
  return stepsTo(game, world, to)[from] ?? NO_WAY;
}

/** What the player has come to of what others vie for. */
function gotByPlayer(game: Game, world: World): number {
  const { aim } = game.design;
  if (aim.want === 'order') return whole(world, AT.next);
  if (aim.want !== 'none') return whole(world, AT.tally);
  let got = whole(world, AT.free) - countOf(world, aim.of);
  for (let body = 0; body < whole(world, AT.bodies); body += 1) {
    if (isVying(game, kindOf(world, body))) got -= mark(world, body, GOT);
  }
  return got;
}

/**
 * Whether one of `kind` has come to the player's aim; or has no less than the
 * player of what there was, and nothing is left to get.
 */
export function isBeaten(game: Game, world: World, kind: KindId): boolean {
  const { aim } = game.design;
  const isAllGone = aim.want === 'none' && countOf(world, aim.of) === 0;
  const goal = goalOf(game, world);
  const enough = isAllGone ? Math.min(goal, gotByPlayer(game, world)) : goal;
  for (let body = 0; body < whole(world, AT.bodies); body += 1) {
    if (kindOf(world, body) !== kind) continue;
    if (mark(world, body, GOT) >= enough) return true;
  }
  return false;
}

/** One among so many, 1 being the first. */
export type Nth = { which: number; among: number };

/** The player's place among those who vie for the aim; null where nobody does. */
export function rankOf(game: Game, world: World): Nth | null {
  const others = vyingIn(game, world);
  if (others.length === 0) return null;
  const mine = gotByPlayer(game, world);
  const ahead = others.filter(({ body, got }) =>
    got === mine
      ? stepsLeft(game, world, body) < stepsLeft(game, world, PLAYER)
      : got > mine,
  );
  return { which: ahead.length + 1, among: others.length + 1 };
}

/**
 * How fast `body`, who vies, is just now, beside the pace of its kind: no two
 * the same, and each the faster the farther the player is ahead of it, and the
 * slower the farther behind, so that whoever plays has company.
 */
export function zealOf(game: Game, world: World, body: number): number {
  const behind = gotByPlayer(game, world) - mark(world, body, GOT);
  const own = 1 - 0.04 * mark(world, body, HUE);
  return own * Math.min(1.4, Math.max(0.8, 1 + 0.12 * behind));
}

/** Which time round the order the player is on; null where once is all. */
export function lapOf({ design }: Game, world: World): Nth | null {
  const among = lapsOf(design);
  const { aim } = design;
  if (aim.want !== 'order' || among < 2) return null;
  const nth = Math.floor((whole(world, AT.next) * among) / aim.count) + 1;
  return { which: Math.min(among, nth), among };
}

/**
 * The way back to the middle of its cell for `body`, where a corner of the
 * wall is between some of it and the next one: `own` and `next` are how far
 * the middles of the two are from it. Null where nothing catches it.
 */
function caughtBy(
  game: Game,
  world: World,
  body: number,
  own: readonly [number, number],
  next: readonly [number, number],
): readonly [number, number] | null {
  const here = cellOf(game, world, body);
  const spare = 0.5 - (game.bodies[kindOf(world, body)]?.halfWidth ?? 0);
  const [offX, offY] = own;
  const [stepX, stepY] = [
    Math.round(next[0] - offX),
    Math.round(next[1] - offY),
  ];
  // Past its own cell on the side away from the middle.
  const [asideX, asideY] =
    stepX === 0 ? [-Math.sign(offX), stepY] : [stepX, -Math.sign(offY)];
  const isPast = Math.abs(stepX === 0 ? offX : offY) > spare;
  if (!isPast || (stepX === 0 && stepY === 0)) return null;
  const corner = cellBeside(game, here, asideX, asideY);
  if (corner !== OFF && !isShut(game, tileAt(world, corner))) return null;
  return stepX === 0 ? [offX, 0] : [0, offY];
}

/**
 * Where one who vies should go now, across and down from where it is; and
 * whether it is wedged against a corner, which it gets off by going just that way,
 * however it points.
 */
type Going = { way: readonly [number, number]; isWedged: boolean };

/**
 * How `body`, who vies, should go now for what it is after, looking `far`
 * steps ahead; null where there is nothing to get to.
 */
export function vie(
  game: Game,
  world: World,
  body: number,
  { after }: Extract<Drive, { do: 'vie' }>,
  far: number,
): Going | null {
  const here = cellOf(game, world, body);
  if (here === OFF) return null;
  const isTile = game.bodies[after] === null;
  const wanted = isTile ? NOBODY : wantedBy(game, world, body, after);
  if (!isTile && wanted === NOBODY) return null;
  const to = isTile
    ? tileFor(game, world, body, after)
    : cellOf(game, world, wanted);
  if (to === OFF) return null;
  if (here === to && !isTile) {
    return { way: towards(game, world, body, wanted), isWedged: false };
  }
  const steps = stepsTo(game, world, to);
  if ((steps[here] ?? NO_WAY) >= NO_WAY) return null;
  const gapTo = (cell: number): readonly [number, number] => [
    gapAcross(game, real(world, body, X), columnOf(game, cell) + 0.5),
    gapAlong(game, real(world, body, Y), rowOf(game, cell) + 0.5),
  ];
  const next = onward(game, world, steps, here, 1);
  const caught = caughtBy(game, world, body, gapTo(here), gapTo(next));
  return {
    way: caught ?? gapTo(onward(game, world, steps, here, far)),
    isWedged: caught !== null,
  };
}
