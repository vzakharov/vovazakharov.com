import { pick } from '@/kernel/shared/lib/collections';

import type { Rolls } from '@/arcade/shared/rolls';

import {
  type Board,
  type Body,
  bodyOf,
  type Control,
  type Deed,
  type Design,
  type Drive,
  isFaller,
  isPlumb,
  isVast,
  type KindId,
  NOTHING,
  type Place,
  type Plan,
  stockOf,
  TICKS,
  tileOf,
  YOU,
} from '../../../design';
import {
  add,
  amendBody,
  amendTile,
  bodyIn,
  type Draft,
  pace,
  score,
  setHunting,
  spare,
  tileIn,
  WALL,
  when,
} from '../../draft';
import { isPacked, packBy } from '../../pack';
import {
  CONTROL_WEIGHTS,
  PLAN_WEIGHTS,
  PLANS_FOR,
  PLAYERS,
} from '../config/pairs';
import { courtOf, courtsFor, setCourt } from './court';

/** The plans too narrow for anything but going from cell to cell. */
const NARROW = new Set<Plan>(['maze', 'caves', 'solid', 'rings', 'lanes']);

/** The ways of steering that leave the board's edge to itself. */
const EDGED = new Set<Control>(['rail', 'rim', 'turret']);

/** What a player who touches nothing can yet do something by. */
const REACHING = new Set<Deed['do']>(['blast', 'call', 'lay']);

/**
 * Whether `control` leaves the player anything to do: two of them have no body
 * to do it with, and one has to be something that falls.
 */
function isUsable(
  { controls, deed, falling }: Draft,
  control: Control,
): boolean {
  if (control === 'tilt') return controls.length === 1;
  if (control === 'drop') return falling !== null;
  return control !== 'hand' || (deed !== null && REACHING.has(deed.do));
}

/** What the stick is, and what the place is laid out as. */
type Setting = readonly [Control, Plan];

/** Every pair the draft still allows. */
export const settingsOf = (draft: Draft): readonly Setting[] =>
  draft.controls
    .filter((control) => isUsable(draft, control))
    .flatMap((control) =>
      (draft.rival === null ? PLANS_FOR[control] : courtsFor(draft, control))
        .filter((plan) => draft.plans.includes(plan))
        .map((plan) => [control, plan] as const),
    );

export function chooseSetting(
  settings: readonly Setting[],
  rolls: Rolls,
): Setting | null {
  if (settings.length === 0) return null;
  const control = rolls.weighed(
    'control',
    [...new Set(settings.map(([one]) => one))].map(
      (one) => [one, CONTROL_WEIGHTS[one]] as const,
    ),
  );
  const plan = rolls.weighed(
    `plan/${control}`,
    settings
      .filter(([one]) => one === control)
      .map(([, one]) => [one, PLAN_WEIGHTS[one]] as const),
  );
  return [control, plan];
}

const square = (side: number) => ({ wide: side, tall: side });

/**
 * How big the well is that a player falls in: on its side where they do so
 * sideways, and square where they may go to any.
 */
function wellOf({ laws, board }: Draft): { wide: number; tall: number } {
  const { wide, tall } = board;
  const { pull, turnsEvery } = laws;
  // Four wells, each as long as a third of the board and as wide.
  if (pull === 'out') return square(wide + 6);
  // Odd, for the core to be in the very middle.
  if (pull === 'centre') return square(Math.floor(tall / 2) * 2 + 3);
  if (turnsEvery > 0) return square(Math.round((wide + tall) / 2));
  return pull === 'left' || pull === 'right'
    ? { wide: tall, tall: wide }
    : { wide, tall };
}

/** As many whole times `every` cells as there is room for each way, and the wall at the end. */
const stretched = ({ wide, tall }: Board, every: number) => ({
  wide: Math.floor(wide / every) * every + 1,
  tall: Math.floor(tall / every) * every + 1,
});

/** The board's size, its lanes a cell wide where it is a maze, which takes odd ones. */
function sized(draft: Draft, plan: Plan, rolls: Rolls): Board {
  const { board, control, rival } = draft;
  const wall = EDGED.has(control) ? NOTHING : board.wall;
  if (rival !== null) return { ...courtOf(control), plan, wall };
  if (control === 'drop') return { ...wellOf(draft), plan, wall };
  // What is laid in lanes begins and ends with a wall, and so takes odd sizes.
  if (plan === 'loop') return { ...stretched(board, 4), plan, wall };
  if (plan === 'maze' && isVast(board)) {
    return { ...stretched(board, 2), plan, wall };
  }
  if (plan !== 'maze') return { ...board, plan, wall };
  const tall = 13 + 2 * rolls.whole('tall', 0, 2);
  return { wide: Math.round((tall * 4) / 3 / 2) * 2 + 1, tall, plan, wall };
}

/** What one nobody has told anything does. */
function idleDrive(draft: Draft, rolls: Rolls): Drive {
  const way = rolls.weighed('way', [
    ['wander', 3],
    ['patrol', 2],
    ['drift', draft.laws.edges === 'void' ? 0 : 1],
    ['flee', draft.control === 'tilt' ? 0 : 1.5],
  ] as const);
  return way === 'flee'
    ? { do: 'flee', whom: YOU, within: rolls.whole('within', 3, 5) }
    : { do: way };
}

/** How a body whose gait is open gets about, by what the place is like. */
function gaitOf(draft: Draft, { drive }: Body, rolls: Rolls): Partial<Body> {
  const { laws, board, control } = draft;
  if (laws.time === 'beat' || NARROW.has(board.plan)) return { gait: 'cells' };
  if (drive.do === 'vie') return pick(PLAYERS[control], 'gait');
  // Under one who falls, everybody is on the ground.
  if (control === 'drop') return { gait: 'free', heavy: true };
  if (isFaller(control)) {
    const walks = ['patrol', 'wander', 'still'].includes(drive.do);
    // What does not go along the ground flies, and flies through ledges.
    return walks
      ? { gait: 'free', heavy: true }
      : { gait: 'free', ghostly: true };
  }
  const isBound = drive.do === 'mimic' || control === 'walk';
  return {
    gait: rolls.happens('cells', isBound ? 0.8 : 0.3) ? 'cells' : 'free',
  };
}

/** Where what the aim is about is stood, for a player who never leaves the edge. */
function raise(draft: Draft): void {
  if (draft.control !== 'rail') return;
  for (const kind of draft.quarry) {
    const tile = tileIn(draft, kind);
    if (tile === null || tile.stock.place === 'floor') continue;
    draft.kinds[kind] = { ...tile, stock: { ...tile.stock, place: 'ranks' } };
  }
}

/** Pegs to swing from, about a leap apart. */
const hangPegs = (draft: Draft): KindId =>
  add(
    draft,
    bodyOf({
      role: 'ground',
      ghostly: true,
      halfWidth: 0.3,
      stock: stockOf(11),
    }),
  );

/** Has a player who falls crush from above whoever would be the end of them. */
function crush(draft: Draft): void {
  const deadly = draft.rules.filter(
    ({ a, b, terms, does }) =>
      a === YOU &&
      terms === 'any' &&
      bodyIn(draft, b) !== null &&
      does.some((effect) => effect.do === 'end' && effect.to === 'a'),
  );
  for (const { b } of deadly) {
    const does = [{ do: 'end', to: 'b' }, score(20)] as const;
    when(draft, YOU, b, 'means', does, 'above');
  }
}

/** Has the heap fall by itself wherever down turns over, for what is a hole one way is a hill the other. */
function loosen(draft: Draft): void {
  for (const [kind, { form, role }] of draft.kinds.entries()) {
    if (form === 'tile' && role !== 'ground') {
      amendTile(draft, kind, { falls: true });
    }
  }
}

/** Puts ground in the middle, in place of a sun, for whoever falls there to stand on. */
function setGround(draft: Draft): void {
  const count = draft.control === 'drop' ? 1 : 3;
  const ground = tileOf({
    role: 'ground',
    solid: true,
    stock: stockOf(count, { place: 'core' }),
  });
  if (draft.sun === null) {
    add(draft, ground);
    return;
  }
  spare(draft, draft.sun);
  amendTile(draft, draft.sun, ground);
}

/** Whether the aim is one that waiting alone would bring about. */
const isWaitedFor = ({ aim }: Draft): boolean =>
  aim.want === 'last' || aim.want === 'band';

/** Whether the player runs or flaps where the ground is not simply below. */
const isAslope = ({ laws }: Draft, control: Control): boolean =>
  isFaller(control) && control !== 'drop' && !isPlumb(laws.pull);

/** The places in mid-air, which only ground below brings within reach. */
const HANGING = new Set<Place>(['centre', 'clump', 'ranks', 'top']);

/** Has whatever would hang in mid-air be about the ground, wherever that is. */
function settle(draft: Draft): void {
  for (const [kind, being] of draft.kinds.entries()) {
    const { stock } = being;
    if (kind === YOU || !HANGING.has(stock.place)) continue;
    draft.kinds[kind] = { ...being, stock: { ...stock, place: 'scattered' } };
  }
}

/** Where the player comes in, `place` being where one steered so would. */
function placeFor(draft: Draft, place: Place): Place {
  if (draft.laws.fills !== NOTHING) return 'edges';
  if (draft.board.plan === 'loop') return 'start';
  if (draft.board.plan === 'lanes') return 'bottom';
  return isAslope(draft, draft.control) ? 'scattered' : place;
}

/** Half the width of a loop's road, in cells. */
const ROAD = 1.5;

/** Has those who vie with the player be nearly as fast as they get to be there, and begin where they do. */
function match(draft: Draft, rolls: Rolls): void {
  const { speed, keeps = 1 } = PLAYERS[draft.control];
  const isOnRoad = draft.board.plan === 'loop';
  for (const [kind, being] of draft.kinds.entries()) {
    if (being.form !== 'body' || being.drive.do !== 'vie') continue;
    amendBody(draft, kind, {
      speed: pace(draft, speed * keeps * (0.8 + 0.12 * rolls.share('zeal'))),
      ...(isOnRoad ? { stock: { ...being.stock, place: 'start' } } : {}),
    });
  }
}

/** Stands the bodies of an order along the road, for it to be gone round so many times. */
function setCourse(draft: Draft, rolls: Rolls): void {
  const { aim, board, rules } = draft;
  if (board.plan !== 'loop' || aim.want !== 'order') return;
  const gate = bodyIn(draft, aim.of);
  if (gate === null) return;
  const isMet = rules.some(({ a, b }) => a === YOU && b === aim.of);
  amendBody(draft, aim.of, {
    // Whoever goes by goes through, on whichever side of the road.
    halfWidth: isMet ? ROAD : gate.halfWidth,
    stock: { ...gate.stock, place: 'along' },
  });
  const laps = isVast(board)
    ? rolls.whole('laps', 1, 2)
    : rolls.whole('laps', 3, 5);
  draft.aim = { ...aim, count: gate.stock.count * laps };
}

/** Says all that the genes left open, by the control and the plan, and hands the game over. */
export function finish(
  draft: Draft,
  control: Control,
  plan: Plan,
  rolls: Rolls,
): Design {
  draft.control = control;
  const { speed, gait, place } = PLAYERS[control];
  const stands = isFaller(control) && control !== 'drop';
  draft.board = sized(draft, plan, rolls);
  if (isAslope(draft, control)) settle(draft);
  if (isFaller(control)) {
    if (draft.laws.pull === 'centre') setGround(draft);
    if (draft.laws.pull === 'none') {
      draft.laws = { ...draft.laws, pull: 'down' };
    }
  }
  // Whoever comes in is in a hollow of it, with everything else beyond.
  if (plan === 'solid') amendTile(draft, WALL, { dug: true });
  if (control === 'swing') hangPegs(draft);
  amendBody(draft, YOU, {
    speed: control === 'drop' ? pace(draft, speed) : speed,
    gait,
    heavy: stands || bodyIn(draft, YOU)?.heavy === true,
    ghostly: control === 'hand',
    stock: stockOf(1, {
      place: placeFor(draft, place),
    }),
  });
  if (draft.rival !== null) setCourt(draft, draft.rival);
  match(draft, rolls);
  setCourse(draft, rolls);
  for (const kind of draft.idle) {
    const isShotAt = draft.deed?.do === 'shoot' && draft.quarry.includes(kind);
    if (isShotAt && rolls.happens(`hunts/${String(kind)}`, 0.5)) {
      setHunting(draft, kind);
      continue;
    }
    amendBody(draft, kind, {
      drive: idleDrive(draft, rolls.under(`idle/${String(kind)}`)),
    });
  }
  for (const kind of draft.loose) {
    const body = bodyIn(draft, kind);
    if (body === null) continue;
    const by = rolls.under(`gait/${String(kind)}`);
    amendBody(draft, kind, gaitOf(draft, body, by));
  }
  for (const [kind, being] of draft.kinds.entries()) {
    if (!isPacked(being)) continue;
    amendBody(draft, kind, {
      pack: packBy(rolls.under(`pack/${String(kind)}`)),
    });
  }
  raise(draft);
  if (control === 'drop') {
    crush(draft);
    if (draft.laws.turnsEvery > 0 || draft.deed?.do === 'flip') loosen(draft);
  }
  // Where the player falls as pieces, the growing heap is the clock.
  if (!isWaitedFor(draft) && control !== 'drop') {
    const most = isVast(draft.board) ? 125 : 85;
    const seconds = Math.max(45, Math.min(120, most / draft.heat));
    draft.losses.push({ when: 'late', ticks: Math.round(seconds * TICKS) });
  }
  const { board, laws, kinds, rules, reactions, aim, losses } = draft;
  const { deed, meter, lives, leads, falling } = draft;
  return {
    seed: rolls.whole('seed', 0, 999_999),
    board,
    laws,
    kinds,
    rules,
    reactions,
    aim,
    losses,
    control,
    deed,
    meter,
    lives,
    quickens: 0.08 + 0.07 * rolls.share('quickens'),
    leads,
    ...(falling === null ? {} : { falling }),
  };
}
