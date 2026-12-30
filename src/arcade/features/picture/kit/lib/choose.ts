import type { Rolls } from '@/arcade/shared/rolls';
import { type Design, isSeenInPart, turnsItself } from '@/arcade/entities/game';

import type { ChipName } from '../../hardware';

/** How a board is looked at. */
export const VIEWS = [
  /** Straight from above, or from the side where things fall. */
  'above',
  /** The same from near by, going along with the player. */
  'near',
  /** Aslant, what is solid standing up. */
  'raised',
  /** As a floor going off to the horizon. */
  'floor',
  /** From behind the player, going along with them. */
  'chase',
  /** Round the wall of a well. */
  'tunnel',
  /** Round a tower that turns as the player goes. */
  'tower',
  /** Out of the player's own eyes. */
  'cockpit',
] as const;
export type Vantage = (typeof VIEWS)[number];

type Weighed<T> = Array<readonly [T, number]>;

/** How much there is to be said for looking from near by: the emptier the board, the more, for all that is on it is a long way from anything. */
function nearness({ kinds, control, board: { plan } }: Design): number {
  if (control === 'rail' || control === 'rim' || control === 'hand') return 0;
  const isOpen = ['open', 'pillars', 'caves', 'loop'].includes(plan);
  let many = 0;
  for (const { stock } of kinds) {
    const isAll = stock.place === 'everywhere' || stock.place === 'lattice';
    many += isAll ? 99 : stock.count;
  }
  return many > 16 ? 0.5 : isOpen ? 5 : 2.5;
}

/** Whether it is played across the board against somebody at the other end, who is to be seen all the time. */
const isMatch = ({ kinds }: Design): boolean =>
  kinds.some((kind) => kind.form === 'body' && kind.drive.do === 'rally');

/** What suits a board there is too much of to be seen whole: a view that goes along with the player. */
const viewsAlong = ({ laws, control }: Design): Weighed<Vantage> => {
  const isFlat = laws.pull === 'none' && laws.turnsEvery === 0;
  const turnsBody = turnsItself(control);
  return [
    ['near', 5],
    ['chase', isFlat ? (turnsBody ? 6 : 3) : 0],
    ['cockpit', isFlat && turnsBody ? 3 : 0],
  ];
};

/** What suits `design`: a view must leave the stick meaning what it says. */
function viewsOf(design: Design): Weighed<Vantage> {
  const { laws, control, board } = design;
  if (isSeenInPart(board)) return viewsAlong(design);
  const isFlat = laws.pull === 'none' && laws.turnsEvery === 0;
  const isRound = laws.edges === 'tube' || laws.edges === 'wrap';
  const turnsBody = turnsItself(control);
  const isBig = board.wide >= 20 && board.tall >= 14;
  const follows =
    control === 'run' ||
    control === 'flap' ||
    control === 'float' ||
    control === 'skid';
  const isWhole = isMatch(design);
  const isOver = isBig && laws.edges !== 'twist' && !isWhole;
  return [
    ['above', 5],
    ['near', isOver ? nearness(design) : 0],
    ['raised', isFlat ? 3.5 : 0],
    ['floor', isFlat ? (control === 'rail' ? 6 : 2.5) : 0],
    [
      'chase',
      isFlat && isBig && !isWhole
        ? control === 'car'
          ? 7
          : follows
            ? 2
            : 0
        : 0,
    ],
    [
      'tunnel',
      isFlat && isRound && !turnsBody
        ? 6
        : isFlat && control === 'rail'
          ? 4
          : 0,
    ],
    ['tower', isRound && laws.pull === 'down' && laws.turnsEvery === 0 ? 9 : 0],
    ['cockpit', isFlat && turnsBody && !isWhole ? 6 : 0],
  ];
}

function chipsOf({ board, kinds }: Design, view: Vantage): Weighed<ChipName> {
  const isPlain = view === 'above';
  const isNear = view === 'near';
  const isWarped = !isPlain && !isNear && view !== 'raised';
  const fits = board.wide <= 26 && board.tall <= 19;
  // Of large dots there are enough for a small board only, or for a part of one.
  const isSmall = board.wide <= 17 && board.tall <= 13;
  return [
    ['board', 5],
    ['early', 3.5],
    ['blocks', (isPlain && isSmall) || isNear ? 3 : 0],
    ['bricks', (isPlain && isSmall) || isNear ? 3 : 0],
    ['home', isWarped ? 0 : 3],
    ['office', 1.5],
    ['green', isWarped ? 1.5 : 3],
    ['terminal', isPlain ? 2 : 0],
    ['vector', view === 'raised' || isNear ? 1.5 : isWarped ? 5 : 3.5],
    ['lcd', isPlain ? 2.5 : 0],
    ['led', isPlain && fits && kinds.length <= 8 ? 1.2 : 0],
  ];
}

/** The hardware a machine has, and the way it shows its board. */
export type Chosen = { chip: ChipName; view: Vantage };

/** What of it is not left to the dice, but asked for by name. */
export type Fixed = Partial<Chosen>;

/** What `design`'s machine has: a view from above where hardware asked for by name could not show it the way the dice say. */
export function chosen(design: Design, rolls: Rolls, fixed: Fixed): Chosen {
  const thrown = fixed.view ?? rolls.weighed('view', viewsOf(design));
  const chips = chipsOf(design, thrown);
  const chip = fixed.chip ?? rolls.weighed('chip', chips);
  const isAble = chips.some(([one, weight]) => one === chip && weight > 0);
  const usual = isSeenInPart(design.board) ? 'near' : 'above';
  return { chip, view: isAble ? thrown : (fixed.view ?? usual) };
}
