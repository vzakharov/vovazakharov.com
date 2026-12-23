import type { Ground, Limb } from '@/cube/shared/lib/acoustics';
import type {
  Gazing,
  InRoom,
  InRoomOf,
  Lying,
  Pose,
  Quarter,
  Shelf,
  Vec3,
} from '@/cube/entities/world';

import type { HoldingDoor } from './door';
import type { Looking, ShrinkMoment } from './look';
import type { Input } from './step';
import type { Stroke } from './stroke';

/** A holed room's hole and shelf, and the look its pill sets off. */
export type Holed = Looking & { quarter: Quarter; shelf: Shelf };

/**
 * One thing that happened to the body in a frame, for whoever makes its
 * sounds and speaks for it. A `step` is a footfall, its `strength` from 0 to 1
 * a run's, on the floor's own footing unless it names the island's `ground`;
 * `pill` is the pill leaving its shelf or coming back to it; a `landing`'s
 * `speed` is in the room sides a second of the floor landed on; a `rung` is a
 * `limb` coming down on the ladder; a `splash` is the body entering or moving
 * through water, its `strength` from 0 (a hand trailed) to 1 (falling in);
 * `matchbox` is one picked up, or a match lying loose; a `match` rasps along the striker, flares, or
 * goes out; `say` is a moment the body has something to say about.
 */
export type Cue =
  | { cue: 'step'; strength: number; ground?: Ground }
  | { cue: 'pill' }
  | { cue: 'matchbox' }
  | { cue: 'match'; does: 'rasps' | 'flares' | 'goes out' }
  | { cue: 'swallow' }
  | { cue: 'rung'; limb: Limb }
  | { cue: 'splash'; strength: number }
  | { cue: 'shrink' }
  | { cue: 'jump' }
  | { cue: 'landing'; speed: number }
  | { cue: 'say'; moment: ShrinkMoment | 'landing' | 'waking' | 'wonder' };

/** Where a taking hand is, or is on its way to or from. */
export type Station = 'down' | 'shelf' | 'eyes' | 'mouth';

/** A hand on its way `from` a station, the wrist turned `wristTurn` radians about its length. */
export type Carrying = { from: Station; wristTurn: number };

/**
 * An act of the hands at a `stage` of it. Its own gaze is where the eyes
 * rested before; `aim` is the gaze that looks at what the hands go to.
 */
type Handling<A extends string, S extends string> = Gazing & {
  act: A;
  stage: S;
  aim: Gazing;
};

/**
 * A body taking the pill of its room, holed as it is: `reaching` for it on
 * the shelf; `inspecting` it before the eyes, in passing unless it `asks`
 * what to do with it, and then until answered; `swallowing` it, or `returning`
 * it to the shelf, the hand `Carrying` it from where it last was.
 */
export type Taking = Holed &
  Carrying &
  Handling<'taking', 'reaching' | 'inspecting' | 'swallowing' | 'returning'> & {
    asks: boolean;
  };

/**
 * What lies there for the taking, as whoever comes for it sees it: a
 * `matchbox`, or, to a player who has one already, a loose `match`.
 */
export type Find = Lying & { as: 'matchbox' | 'match' };

/**
 * A body taking the `find`: `reaching` for it; `asking` the world for it, its
 * hand on it; then `raising` it to its eyes, a matchbox to be opened there,
 * and pocketing it, or `withdrawing` without it.
 */
type Pocketing = Handling<
  'pocketing',
  'reaching' | 'asking' | 'raising' | 'withdrawing'
> & { find: Find };

/**
 * A body putting a match to a mannequin at `to`: `raising` its hands;
 * `poised` to strike, the match at some `stroke`, and `walked` seconds
 * without a stop; the match `flaring`; `carrying` it over; `touching` the
 * mannequin with it, until the world answers; and `lowering` its hands,
 * having `reached` the mannequin or not.
 */
type Striking = Handling<
  'striking',
  'raising' | 'poised' | 'flaring' | 'carrying' | 'touching' | 'lowering'
> & {
  to: Vec3;
  stroke: Stroke;
  match: 'fresh' | 'lit' | 'out';
  walked: number;
  reached: boolean;
};

/**
 * What the body is in the middle of, for `actFor` seconds: `taking` its
 * room's pill; `pocketing` a find; `striking` a match; `shrinking` where it stood when it swallowed, its gaze resting
 * at `yaw` and `elevation` under whatever the look does with it; `falling`
 * from `from` into the shaft at `to`; or `landing`, its knees giving, on the
 * floor below.
 */
type Act = { actFor: number } & (
  | Taking
  | Pocketing
  | Striking
  | (Looking & Gazing & { act: 'shrinking' })
  | { act: 'falling'; from: InRoom; to: InRoom }
  | { act: 'landing' }
);

/** What happened to a body in the frame that made it. */
export type Cued = { cues: readonly Cue[] };

/** A body on its feet: the metres walked since its last footfall. */
export type Striding = Cued & { strode: number };

/**
 * The body and what it is up to. `act` is null while it stands or walks,
 * whole or shrunk, which its pose's scale tells apart; `pill` is the one off
 * its shelf, in the hand or swallowed and not yet out of sight; `strode` is how
 * far it has walked since its last footfall, in its own room sides; `cues` is
 * what happened in the frame that made this player.
 */
export type Player = HoldingDoor &
  Striding & {
    act: Act | null;
    pill: InRoomOf | null;
  };

export type Acting<A extends Act['act']> = Player & {
  act: Act & { act: A };
};

export const NO_CUES: readonly Cue[] = [];

/** A body standing at `pose` with nothing going on. */
export const standingAt = (pose: Pose): Player => ({
  pose,
  act: null,
  pill: null,
  door: null,
  strode: 0,
  cues: NO_CUES,
});

/** Whether `player` stands or walks, rather than takes, shrinks, falls or lands. */
export const isStanding = ({ act }: Player): boolean => act === null;

/**
 * What `player` has its hand on and waits to be told of: the matchbox it
 * takes, or the mannequin it lights, in the room it stands in.
 */
export function askedOf({ act }: Player): 'take' | 'light' | null {
  if (act?.act === 'pocketing' && act.stage === 'asking') return 'take';
  return act?.act === 'striking' && act.stage === 'touching' ? 'light' : null;
}

/** Whether `player` holds a match to its box, waiting for the stroke. */
export const isPoised = ({ act }: Player): boolean =>
  act?.act === 'striking' && act.stage === 'poised';

/** The pill `player` sees gone from its shelf, if any. */
export const takenOf = ({ pill }: Player): InRoomOf | null => pill;

export const noWalk = (input: Input): Input => ({
  ...input,
  walk: 0,
  strafe: 0,
});
