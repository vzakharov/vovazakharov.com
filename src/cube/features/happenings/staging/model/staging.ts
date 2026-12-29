import type { Loud } from '@/sound/shared/signal';

import type { RoomCue } from '@/cube/shared/lib/acoustics';
import type {
  DoorWall,
  Floored,
  InSetting,
  Quad,
  Room,
  Vec3,
} from '@/cube/entities/world';

/** A thing that began at a second since the epoch. */
type Begun = { sinceEpoch: number };

/**
 * How loud a sound is, from 0 to 1, and the second since the epoch it began at:
 * the same on every frame it sounds, so a listener plays it once and knows how
 * far into it the room already is.
 */
export type Sounded = Begun & Loud;

/** What a sound is, and where in the room's frame it comes from. */
export type FromRoom<Cue extends string> = { cue: Cue; source: Vec3 };

/** A sound a room is making at an instant. */
export type RoomSound = Sounded & FromRoom<RoomCue>;

/** What a room shows and sounds like at one instant, in its own frame. */
export type Happening = {
  quads: readonly Quad[];
  sounds: readonly RoomSound[];
};

const NO_QUADS: readonly Quad[] = Object.freeze([]);
const NO_SOUNDS: readonly RoomSound[] = Object.freeze([]);

/** The one value every room where nothing goes on answers with. */
export const NOTHING: Happening = Object.freeze({
  quads: NO_QUADS,
  sounds: NO_SOUNDS,
});

/** The names an act draws its chances by. */
export const DRAWS = [
  'kind',
  'start',
  'lasts',
  'side',
  'way',
  'spot',
  'u',
  'v',
  'yaw',
  'paint',
  'hold',
  'raise',
  'spread',
  'head',
  'lean',
] as const;
type Draw = (typeof DRAWS)[number];

/**
 * An act's own chances, each uniform on `[0, 1)` and the same at every instant
 * of its run, `turn` telling apart the draws of its parts.
 */
export type Chanced = { chance: (draw: Draw, turn?: number) => number };

/** An act's run: the second since the epoch it began at, how many seconds it lasts, and its chances. */
export type Run = Begun &
  Chanced & {
    lastsFor: number;
  };

/**
 * The portal door within `POINTS_WITHIN` rooms of `room`, null where there is
 * none, and undefined while the search for it has not answered.
 */
export type PortalsNear = (room: Room) => DoorWall | null | undefined;

/** What knows the portals near rooms. */
export type NearPortals = { portalNear: PortalsNear };

/** Where an act plays: its room, and the portals near it. */
export type Staged = NearPortals & InSetting;

/** How many seconds into its run an act is. */
export type Aged = { age: number };

/**
 * One act as it stands at an instant: its run, the room it plays in, on floor
 * `n`, and how far into the run the instant is.
 */
export type Staging = Run &
  Floored &
  Staged &
  Aged & {
    /** Whether the viewer has the room's phone in hand. */
    offHook?: boolean;
  };

/** An act: what it shows and sounds like at the instant staged. */
export type Act = (staging: Staging) => Happening;

/** `quads` and `sounds` as an answer: `NOTHING` itself where both are empty. */
export const shown = (
  quads: readonly Quad[],
  sounds: readonly RoomSound[] = NO_SOUNDS,
): Happening =>
  quads.length === 0 && sounds.length === 0 ? NOTHING : { quads, sounds };

export const heard = (sounds: readonly RoomSound[]): Happening =>
  shown(NO_QUADS, sounds);

/**
 * `cue` if it sounds at the instant staged: it starts `after` seconds into
 * the act and is `long` seconds of sound.
 */
export function sounding(
  { sinceEpoch, age }: Staging,
  cue: RoomCue,
  source: Vec3,
  loudness: number,
  [after, long]: readonly [number, number],
): RoomSound[] {
  return age >= after && age < after + long
    ? [{ cue, source, loudness, sinceEpoch: sinceEpoch + after }]
    : [];
}

/**
 * A phone ringing: where it stands, and which ring it is on, told apart from
 * every other there ever is in that room.
 */
export type Ringing = { phone: Vec3; ring: string };
