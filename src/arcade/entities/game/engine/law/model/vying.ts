import type { Drive, KindId } from '../../../design';
import {
  AT,
  cellOf,
  columnOf,
  countOf,
  type Game,
  gapAcross,
  gapAlong,
  GOT,
  HUE,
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

/** Whether one of `kind` has come to the player's aim. */
export function isBeaten(game: Game, world: World, kind: KindId): boolean {
  const goal = goalOf(game, world);
  for (let body = 0; body < whole(world, AT.bodies); body += 1) {
    if (kindOf(world, body) === kind && mark(world, body, GOT) >= goal) {
      return true;
    }
  }
  return false;
}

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
function gotByPlayer(game: Game, world: World, theirs: number): number {
  const { aim } = game.design;
  if (aim.want === 'order') return whole(world, AT.next);
  if (aim.want !== 'none') return whole(world, AT.tally);
  return whole(world, AT.free) - countOf(world, aim.of) - theirs;
}

/** One among so many, 1 being the first. */
export type Nth = { nth: number; among: number };

/** The player's place among those who vie for the aim; null where nobody does. */
export function rankOf(game: Game, world: World): Nth | null {
  const others = vyingIn(game, world);
  if (others.length === 0) return null;
  const theirs = others.reduce((sum, { got }) => sum + got, 0);
  const mine = gotByPlayer(game, world, theirs);
  const ahead = others.filter(({ body, got }) =>
    got === mine
      ? stepsLeft(game, world, body) < stepsLeft(game, world, PLAYER)
      : got > mine,
  );
  return { nth: ahead.length + 1, among: others.length + 1 };
}

/** Which time round the order the player is on; null where once is all. */
export function lapOf(game: Game, world: World): Nth | null {
  const { aim, kinds } = game.design;
  if (aim.want !== 'order') return null;
  const many = Math.max(1, kinds[aim.of]?.stock.count ?? 1);
  const among = Math.ceil(aim.count / many);
  if (among < 2) return null;
  const nth = Math.floor(whole(world, AT.next) / many) + 1;
  return { nth: Math.min(among, nth), among };
}

/**
 * How far across and down `body`, who vies, should go now for what it is
 * after, looking `far` steps ahead; null where there is nothing to get to.
 */
export function vie(
  game: Game,
  world: World,
  body: number,
  { after }: Extract<Drive, { do: 'vie' }>,
  far: number,
): readonly [number, number] | null {
  const here = cellOf(game, world, body);
  if (here === OFF) return null;
  const isTile = game.bodies[after] === null;
  const wanted = isTile ? NOBODY : wantedBy(game, world, body, after);
  if (!isTile && wanted === NOBODY) return null;
  const to = isTile
    ? tileFor(game, world, body, after)
    : cellOf(game, world, wanted);
  if (to === OFF) return null;
  if (here === to && !isTile) return towards(game, world, body, wanted);
  const steps = stepsTo(game, world, to);
  if ((steps[here] ?? NO_WAY) >= NO_WAY) return null;
  const at = onward(game, steps, here, far);
  return [
    gapAcross(game, real(world, body, X), columnOf(game, at) + 0.5),
    gapAlong(game, real(world, body, Y), rowOf(game, at) + 0.5),
  ];
}
