import type { Laddered } from '@/cube/entities/island';
import type {
  InRoomOf,
  Outside,
  Pose,
  Posed,
  Quad,
  Whereabouts,
} from '@/cube/entities/world';
import type { Charting } from '@/cube/features/atlas';

import type { OutsideLens } from '../lib/outside-lens';
import type { HeldOpen, ScenePlay } from '../lib/play';
import type { Building, SignOf } from './cube-mesh';
import type { Heard } from './going-on';
import type { Hinting } from './quality';
import type { Drawing } from './renderer';

/** An eye outside the cube and the lens it sees through. */
export type OutsideEye = { outside: Outside; lens: OutsideLens };

/**
 * What one frame draws: the eye's pose, the pill taken, if any, and
 * `moving`, what is in the rooms for this frame alone, each quad in its own
 * room's frame. An eye outside the cube is `outside`, its pose then kept for
 * its return, and sees through `lens`, `OUTSIDE_LENS` where none is given.
 * An eye on floor 1 given a `lens` sees through it too, in its floor's
 * place: the eye getting used to the doorway's light. The ladder stands at
 * the doorway until `ladderGone` is true. `door` is the one the body holds
 * open, which the eye sees through until it has swung shut.
 */
type Frame = Posed &
  Partial<OutsideEye> &
  Laddered &
  HeldOpen & {
    taken: InRoomOf | null;
    moving: readonly Quad[];
  };

/**
 * Moves the eye one frame on: the pose it was at, the seconds since the last
 * frame and the signs around it in, the frame to draw out. Whatever moves the
 * eye — input, collision, a fall — is one of these.
 */
type FrameHook = (pose: Pose, seconds: number, signOf: SignOf) => Frame;

/** Whether the walk is paused: no frame moves the eye or is drawn while it is. */
export type Pausable = { paused: () => boolean };

/** `onError` hears a device lost or a build that threw. */
export type CubeOptions = Building &
  Pausable & {
    start: Pose;
    onFrame: FrameHook;
    /**
     * Every frame, what the rooms in view are sounding at its instant, and
     * where the eye drawn is: the outside eye when it is outside.
     */
    onHeard: (heard: readonly Heard[], at: Whereabouts) => void;
    /** The instant a frame is drawn at, in milliseconds since the epoch. */
    now: () => number;
    /** Hears that the browser has no WebGPU; nothing is drawn then. */
    onUnsupported: () => void;
  };

/** What a frame meter reads of a loop: how many frames it has drawn so far. */
export type Counted = { frames: () => number };

/**
 * The play hook's calls, which the page also drives itself; `refresh`, which
 * rebuilds the mesh once a purchase changes what it draws; the GPU's time per
 * stage, as the renderer gives it; where the eye is, for its map; and its end.
 */
export type CubeScene = ScenePlay &
  Drawing &
  Counted &
  Hinting &
  Charting & { refresh: () => void };
