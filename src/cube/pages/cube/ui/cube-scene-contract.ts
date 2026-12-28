import type { Laddered } from '@/cube/entities/island';
import type { WithAltered } from '@/cube/entities/ledger';
import type {
  Ajar,
  InRoomOf,
  Outside,
  Pose,
  Posed,
  Quad,
  Room,
  Whereabouts,
} from '@/cube/entities/world';
import type { Charting } from '@/cube/features/atlas';

import type { WithHung } from '../lib/drawings';
import type { OutsideLens } from '../lib/outside-lens';
import type { AtHand, ScenePlay } from '../lib/play';
import type { Arcade } from './arcade';
import type { Building, Known } from './cube-mesh';
import type { Heard } from './going-on';
import type { Hinting } from './quality';
import type { Drawing } from './renderer';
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
 * eye sees through until it has swung shut, `pushed` one a being has thrown
 * open in its sight, and `handLight` the flame in its hand.
 */
type Frame = Posed &
  Partial<OutsideEye> &
  Laddered &
  AtHand &
  Moving & {
    taken: InRoomOf | null;
    pushed?: Ajar | null;
  };

/**
 * Moves the eye one frame on: the pose it was at, the seconds since the last
 * frame and what the rooms around it hold in, the frame to draw out. Whatever
 * moves the eye — input, collision, a fall — is one of these.
 */
type FrameHook = (pose: Pose, seconds: number, known: Known) => Frame;

/** Has the room whose phone is in the player's hand, null where none is. */
export type WithOffHook = { offHook: () => Room | null };

/** Whether the walk is paused: no frame moves the eye or is drawn while it is. */
export type Pausable = { paused: () => boolean };

/** `onError` hears a device lost or a build that threw. */
export type CubeOptions = Building &
<<<<<<< HEAD
  Pausable & {
    start: Pose;
    onFrame: FrameHook;
=======
  WithAltered &
  WithOffHook &
  WithVisitors &
  WithHung &
  Clocked & {
    arcade: Arcade;
    start: Pose;
    onFrame: FrameHook;
    /** Hears that the browser has no WebGPU; nothing is drawn then. */
    onUnsupported: () => void;
>>>>>>> origin/main
    /**
     * Every frame, what the rooms in view are sounding at its instant, and
     * where the eye drawn is: the outside eye when it is outside.
     */
    onHeard: (heard: readonly Heard[], at: Whereabouts) => void;
<<<<<<< HEAD
    /** The instant a frame is drawn at, in milliseconds since the epoch. */
    now: () => number;
    /** Hears that the browser has no WebGPU; nothing is drawn then. */
    onUnsupported: () => void;
  };

/** What a frame meter reads of a loop: how many frames it has drawn so far. */
export type Counted = { frames: () => number };
=======
  };

/** Rebuilds the mesh once the world has changed what it draws. */
export type Refreshing = { refresh: () => void };
>>>>>>> origin/main

/**
 * The play hook's calls, which the page also drives itself; the GPU's time per
 * stage, as the renderer gives it; where the eye is, for its map; and its end.
 */
<<<<<<< HEAD
export type CubeScene = ScenePlay &
  Drawing &
  Counted &
  Hinting &
  Charting & { refresh: () => void };
=======
export type CubeScene = ScenePlay & Drawing & Hinting & Charting & Refreshing;
>>>>>>> origin/main
