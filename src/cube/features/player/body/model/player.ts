import type { WithSpeed } from '@/kernel/shared/typings';

import type {
  Gazing,
  InQuarter,
  InRoom,
  InRoomOf,
  Pose,
  Shelf,
  Vec3,
} from '@/cube/entities/world';

import { type Cued, NO_CUES } from './cue';
import type { HoldingDoor } from './door';
import type { WithFound } from './found';
import type { Looking } from './look';
import type { WithMatch } from './match';
import type { WithSlips } from './slip';
import type { Input } from './step';
import type { WithThrown } from './thrown';

/** A holed room's hole and shelf, and the look its pill sets off. */
export type Holed = Looking & InQuarter & { shelf: Shelf };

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
 * A body putting what is in its hands to something at `to`: `readying` it where
 * it is not ready yet, a match not lit or a sheet not up, `reaching` the thing
 * with it, `touching` it until the world answers, and `withdrawing`, what it
 * came for `isDone` or not.
 */
type Putting<A extends string> = Handling<
  A,
  'readying' | 'reaching' | 'touching' | 'withdrawing'
> & {
  to: Vec3;
  isDone: boolean;
};

/** Feet on their way down: how high they are off their floor's level, and how fast they go, in its room sides. */
export type Dropping = WithSpeed & { feet: number };

/**
 * A body on its way up over the `edge` of a platform it stood `under`, in whose
 * room the edge is: `climbsAt` is the yaw it goes at, and `by` how far that
 * takes it.
 */
export type Climbing = {
  act: 'climbing';
  under: Pose;
  by: InRoom;
  edge: InRoom;
  climbsAt: number;
};

/**
 * What the body is in the middle of, for `actFor` seconds: `taking` its
 * room's pill; `lighting` a mannequin; `pinning` its sheet up on a wall that
 * faces `faceward`; `shrinking` where it stood when it swallowed, its gaze
 * resting at `yaw` and `elevation` under whatever the look does with it;
 * `falling` from `from` into the shaft at `to`, over ground that is `over` its
 * floor's level; `dropping` off an edge, its feet as far off its floor's level
 * and as fast as it says; `landing`, its knees giving, on what was below; or
 * `climbing` back up.
 */
type Act = { actFor: number } & (
  | Taking
  | Putting<'lighting'>
  | (Putting<'pinning'> & { faceward: Vec3 })
  | (Looking & Gazing & { act: 'shrinking' })
  | { act: 'falling'; from: InRoom; to: InRoom; over: number }
  | ({ act: 'dropping' } & Dropping)
  | { act: 'landing' }
  | Climbing
);

/** A body on its feet: the metres walked since its last footfall. */
export type Striding = Cued & { strode: number };

/**
 * The body and what it is up to. `act` is null while it stands or walks, whole
 * or shrunk, which its pose's scale tells apart; `pill` is the one off its
 * shelf, in the hand or swallowed and not yet out of sight; `match` the one in
 * the hands, and `found` the find a hand has gone to, either of which it may
 * walk about with; `thrown` the last match they threw, while there is anything
 * of it to see; `strode` is how far it has walked since its last footfall, in
 * its own room sides; `leant`, for how many seconds it has walked into an edge
 * it could climb; `slips` is what a track has lately done to its feet; `cues`
 * is what happened in the frame that made this player.
 */
export type Player = WithMatch &
  WithFound &
  WithThrown &
  HoldingDoor &
  Striding &
  WithSlips & {
    act: Act | null;
    pill: InRoomOf | null;
    leant: number;
  };

export type Acting<A extends Act['act']> = Player & {
  act: Act & { act: A };
};

/** A body standing at `pose` with nothing going on. */
export const standingAt = (pose: Pose): Player => ({
  pose,
  act: null,
  pill: null,
  match: null,
  found: null,
  thrown: null,
  door: null,
  strode: 0,
  leant: 0,
  slips: [],
  cues: NO_CUES,
});

/** Whether `player` stands or walks, rather than takes, shrinks, falls or lands. */
export const isStanding = ({ act }: Player): boolean => act === null;

/**
 * What `player` waits to be told of: the find it reaches for, from the moment
 * it does, or the mannequin its hand is on, or the wall its sheet is.
 */
export function askedOf({
  act,
  found,
}: Player): 'take' | 'light' | 'pin' | null {
  if (found?.told === null) return 'take';
  if (act?.act !== 'lighting' && act?.act !== 'pinning') return null;
  if (act.stage !== 'touching') return null;
  return act.act === 'lighting' ? 'light' : 'pin';
}

/** The pill `player` sees gone from its shelf, if any. */
export const takenOf = ({ pill }: Player): InRoomOf | null => pill;

export const noWalk = (input: Input): Input => ({
  ...input,
  walk: 0,
  strafe: 0,
});
