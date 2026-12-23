import type {
  Gazing,
  InQuarter,
  InRoom,
  InRoomOf,
  Lying,
  Pose,
  Shelf,
  Vec3,
} from '@/cube/entities/world';

import { type Cued, NO_CUES } from './cue';
import type { HoldingDoor } from './door';
import type { Looking } from './look';
import type { WithMatch } from './match';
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
 * A body lighting a mannequin at `to`: `striking` the match where
 * it is not yet lit, `reaching` the mannequin with the flame,
 * `touching` it until the world answers, and `withdrawing`, the mannequin
 * `caught` or not.
 */
type Lighting = Handling<
  'lighting',
  'striking' | 'reaching' | 'touching' | 'withdrawing'
> & {
  to: Vec3;
  caught: boolean;
};

/**
 * What the body is in the middle of, for `actFor` seconds: `taking` its
 * room's pill; `pocketing` a find; `lighting` a mannequin; `shrinking` where it stood when it swallowed, its gaze resting
 * at `yaw` and `elevation` under whatever the look does with it; `falling`
 * from `from` into the shaft at `to`; or `landing`, its knees giving, on the
 * floor below.
 */
type Act = { actFor: number } & (
  | Taking
  | Pocketing
  | Lighting
  | (Looking & Gazing & { act: 'shrinking' })
  | { act: 'falling'; from: InRoom; to: InRoom }
  | { act: 'landing' }
);

/** A body on its feet: the metres walked since its last footfall. */
export type Striding = Cued & { strode: number };

/**
 * The body and what it is up to. `act` is null while it stands or walks,
 * whole or shrunk, which its pose's scale tells apart; `pill` is the one off
 * its shelf, in the hand or swallowed and not yet out of sight; `match` the one in the
 * hands, which it may walk about with; `thrown` the last one they threw,
 * while there is anything of it to see; `strode` is how
 * far it has walked since its last footfall, in its own room sides; `cues` is
 * what happened in the frame that made this player.
 */
export type Player = WithMatch &
  WithThrown &
  HoldingDoor &
  Striding & {
    act: Act | null;
    pill: InRoomOf | null;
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
  thrown: null,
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
  return act?.act === 'lighting' && act.stage === 'touching' ? 'light' : null;
}

/** The pill `player` sees gone from its shelf, if any. */
export const takenOf = ({ pill }: Player): InRoomOf | null => pill;

export const noWalk = (input: Input): Input => ({
  ...input,
  walk: 0,
  strafe: 0,
});
