import type { Rolls } from '@/arcade/shared/rolls';

import {
  type Board,
  type Body,
  bodyOf,
  type Control,
  type Deed,
  type Design,
  type Drive,
  type KindId,
  NOTHING,
  type Plan,
  stockOf,
  TICKS,
  YOU,
} from '../../design';
import {
  CONTROL_WEIGHTS,
  PLAN_WEIGHTS,
  PLANS_FOR,
  PLAYERS,
} from '../config/pairs';
import {
  add,
  amendBody,
  amendTile,
  bodyIn,
  type Draft,
  pace,
  score,
  tileIn,
  WALL,
  when,
} from '../lib/draft';
import { setHunting } from '../lib/moving';
import { courtOf, courtsFor, setCourt } from './court';

/** The plans too narrow for anything but going from cell to cell. */
const NARROW = new Set<Plan>(['maze', 'caves', 'solid', 'rings', 'lanes']);

/** The ways of steering that leave the board's edge to itself. */
const EDGED = new Set<Control>(['rail', 'rim', 'turret']);

/** What a player who touches nothing can yet do something by. */
const REACHING = new Set<Deed['do']>(['blast', 'call', 'lay']);

/** Whether `control` leaves the player anything to do: two of them have no body to do it with, and one has to be something that falls. */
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

/** The board's size, its lanes a cell wide where it is a maze, which takes odd ones. */
function sized(draft: Draft, plan: Plan, rolls: Rolls): Board {
  const { board, control, rival } = draft;
  const wall = EDGED.has(control) ? NOTHING : board.wall;
  if (rival !== null) return { ...courtOf(control), plan, wall };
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
  const falls = laws.pull === 'down';
  // Under one who falls, everybody is on the ground.
  if (control === 'drop') return { gait: 'free', heavy: true };
  if (falls && (control === 'run' || control === 'flap')) {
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
      size: 0.3,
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

/** Whether the aim is one that waiting alone would bring about. */
const isWaitedFor = ({ aim }: Draft): boolean =>
  aim.want === 'last' || aim.want === 'band';

/** Says all that the genes left open, by the control and the plan, and hands the game over. */
export function finish(
  draft: Draft,
  control: Control,
  plan: Plan,
  rolls: Rolls,
): Design {
  draft.control = control;
  const encloses = draft.laws.fills !== NOTHING;
  const { speed, gait, place } = PLAYERS[control];
  const stands = control === 'run' || control === 'flap';
  if (stands || control === 'drop')
    draft.laws = { ...draft.laws, pull: 'down' };
  draft.board = sized(draft, plan, rolls);
  // Whoever comes in is in a hollow of it, with everything else beyond.
  if (plan === 'solid') amendTile(draft, WALL, { dug: true });
  if (control === 'swing') hangPegs(draft);
  amendBody(draft, YOU, {
    speed: control === 'drop' ? pace(draft, speed) : speed,
    gait,
    heavy: stands || bodyIn(draft, YOU)?.heavy === true,
    ghostly: control === 'hand',
    stock: stockOf(1, {
      place: encloses ? 'edges' : plan === 'lanes' ? 'bottom' : place,
    }),
  });
  if (draft.rival !== null) setCourt(draft, draft.rival);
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
  raise(draft);
  if (control === 'drop') crush(draft);
  // Where the player falls, the heap is what there is no time for.
  if (!isWaitedFor(draft) && control !== 'drop') {
    const seconds = Math.max(45, Math.min(120, 85 / draft.heat));
    draft.losses.push({ when: 'late', ticks: Math.round(seconds * TICKS) });
  }
  const { board, laws, kinds, rules, reactions, aim, losses } = draft;
  const { deed, meter, lives, leads, falling } = draft;
  return {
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
