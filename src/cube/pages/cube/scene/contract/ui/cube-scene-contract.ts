import type { Laddered } from '@/cube/entities/island';
import type { WithAltered } from '@/cube/entities/ledger';
import type {
  InRoomOf,
  Jolted,
  Outside,
  Pose,
  Posed,
  Quad,
  Room,
  Stride,
  Tipped,
  Whereabouts,
} from '@/cube/entities/world';
import type { Charting } from '@/cube/features/atlas';
import type { WithHung } from '@/cube/features/paper';
import type { WithPushed } from '@/cube/features/player';

import type { WithArcade } from '../../../arcade';
import type { Heard } from '../../../cast';
import type { OutsideLens } from '../../../lens';
import type { Drawing } from '../../../painter';
import type { Building, Known } from '../../../room';
import type { AtHand, ScenePlay } from '../../../start';
import type { Hinting } from '../../quality';
import type { WithVisitors } from './visitors';

/** An eye outside the cube and the lens it sees through. */
export type OutsideEye = { outside: Outside; lens: OutsideLens };

/** What is in the rooms for one frame alone, each quad in its own room's frame. */
export type Moving = { moving: readonly Quad[] };

/** Drawn, or walked, by a clock of its own. */
export type Clocked = {
  /** The instant a frame is drawn at, in milliseconds since the epoch. */
  now: () => number;
};

/**
 * What one frame draws: the eye's pose, the pill taken, if any, and what moves
 * in the rooms. An eye outside the cube is `outside`, its pose then kept for
 * its return, and sees through `lens`, `OUTSIDE_LENS` where none is given. An
 * eye on floor 1 given a `lens` sees through it too, in its floor's place: the
 * eye getting used to the doorway's light. The ladder stands at the doorway
 * until `ladderGone` is true. `door` is the one the body holds open, which the
 * eye sees through until it has swung shut, and `handLight` the flame in its
 * hand. An eye inside is level where no `roll` is given, and where `pose` has it
 * where no `jolt` is; one that rides is in a `stride` of its line.
 */
type Frame = Posed &
  Partial<OutsideEye> &
  Partial<Tipped & Jolted> &
  Laddered &
  AtHand &
  Moving & {
    taken: InRoomOf | null;
    stride?: Stride | null;
  };

/**
 * Moves the eye one frame on: the pose it was at, the seconds since the last
 * frame and what the rooms around it hold, a door others have open among them,
 * in, the frame to draw out. Whatever moves the eye — input, collision, a fall —
 * is one of these.
 */
type FrameHook = (
  pose: Pose,
  seconds: number,
  known: Known & WithPushed,
) => Frame;

/** Has the room whose phone is in the player's hand, null where none is. */
export type WithOffHook = { offHook: () => Room | null };

/** `onError` hears a device lost or a build that threw. */
export type CubeOptions = Building &
  WithAltered &
  WithOffHook &
  WithVisitors &
  WithHung &
  WithArcade &
  Clocked & {
    start: Pose;
    onFrame: FrameHook;
    /** Hears that the browser has no WebGPU; nothing is drawn then. */
    onUnsupported: () => void;
    /**
     * Every frame, what the rooms in view are sounding at its instant, and
     * where the eye drawn is: the outside eye when it is outside.
     */
    onHeard: (heard: readonly Heard[], at: Whereabouts) => void;
  };

/** What a frame meter reads of a loop: how many frames it has drawn so far. */
export type Counted = { frames: () => number };

/** Rebuilds the mesh once the world has changed what it draws. */
export type Refreshing = { refresh: () => void };

/**
 * The play hook's calls, which the page also drives itself; the GPU's time per
 * stage, as the renderer gives it; where the eye is, for its map; and its end.
 */
export type CubeScene = ScenePlay &
  Drawing &
  Counted &
  Hinting &
  Charting &
  Refreshing;
