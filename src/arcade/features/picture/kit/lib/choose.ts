import type { Design } from '@/arcade/entities/game';
import type { Rolls } from '@/arcade/shared/rolls';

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
export type View = (typeof VIEWS)[number];

type Weighed<T> = Array<readonly [T, number]>;

/** What suits `design`: a view must leave the stick meaning what it says. */
function viewsOf({ laws, control, board }: Design): Weighed<View> {
  const isFlat = laws.pull === 'none' && laws.turns === 0;
  const isRound = laws.edges === 'tube' || laws.edges === 'wrap';
  const turnsBody = control === 'ship' || control === 'turret';
  const isBig = board.wide >= 20 && board.tall >= 14;
  const follows =
    control === 'run' ||
    control === 'flap' ||
    control === 'float' ||
    control === 'skid';
  return [
    ['above', 5],
    ['near', follows && isBig && laws.edges !== 'twist' ? 2 : 0],
    ['raised', isFlat ? 3.5 : 0],
    ['floor', isFlat ? (control === 'rail' ? 6 : 2.5) : 0],
    ['chase', isFlat && !turnsBody && follows && isBig ? 2 : 0],
    [
      'tunnel',
      isFlat && isRound && !turnsBody
        ? 6
        : isFlat && control === 'rail'
          ? 4
          : 0,
    ],
    ['tower', isRound && laws.pull === 'down' && laws.turns === 0 ? 9 : 0],
    ['cockpit', isFlat && turnsBody ? 6 : 0],
  ];
}

function chipsOf({ board, kinds }: Design, view: View): Weighed<ChipName> {
  const isPlain = view === 'above';
  const isNear = view === 'near';
  const isWarped = !isPlain && !isNear && view !== 'raised';
  const fits = board.wide <= 26 && board.tall <= 19;
  return [
    ['board', 5],
    ['early', 3.5],
    ['blocks', (isPlain && fits) || isNear ? 2 : 0],
    ['bricks', (isPlain && fits) || isNear ? 2.5 : 0],
    ['home', isWarped ? 0 : 3],
    ['office', 1.5],
    ['green', isWarped ? 1.5 : 3],
    ['terminal', isPlain ? 2 : 0],
    ['vector', view === 'raised' || isNear ? 1.5 : isWarped ? 5 : 3.5],
    ['lcd', isPlain ? 2.5 : 0],
    ['led', isPlain && fits && kinds.length <= 8 ? 1.2 : 0],
  ];
}

/** The hardware a machine has and the way it shows its board. */
export function chosen(
  design: Design,
  rolls: Rolls,
): { chip: ChipName; view: View } {
  const view = rolls.weighed('view', viewsOf(design));
  return { view, chip: rolls.weighed('chip', chipsOf(design, view)) };
}
