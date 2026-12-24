import type { WithOnError } from '@/kernel/shared/typings';

import type { FrameCounts } from '@/island/shared/frame';
import type { Look } from '@/island/shared/play';
import type { TimeKeys } from '@/island/features/clock';
import type { EyeControls, HintShowing } from '@/island/features/eye';

import type { Pace } from '../lib/pace';
import type { Pose } from '../lib/place-hash';
import type { Where } from '../lib/where-line';
import type { Without } from '../lib/without';
import type { Started } from './painter';

/** A scene with `LOOKS`. */
type LookSwitch = {
  /** Draws in `look`, plain being the default; a look the browser cannot draw is not taken. */
  readonly setLook: (look: Look) => void;
  /** Steps to the look after the current one: what the page's look button does. */
  readonly stepLook: () => void;
};

type LookTold = {
  /** Told each look as it is chosen, by a key, the page's button or play. */
  onLook: (look: Look) => void;
};

export type IslandScene = LookSwitch &
  Started & {
    /** Whether this browser can draw `look`. */
    readonly offers: (look: Look) => boolean;
    /** Steps the eye `dt` seconds by the player's input (none under play) and draws; returns the metres it moved. */
    readonly frame: (dt: number) => number;
    /** Puts the eye `m` metres up; resolves once every tile it then selects is drawn. */
    readonly setHeight: (m: number) => Promise<void>;
    /** Puts the eye `m` metres over latitude `lat`, longitude `lon` (degrees, east positive), its heading kept, resolving as `setHeight` does. */
    readonly moveTo: (lat: number, lon: number, m: number) => Promise<void>;
    /** Sets the clock to `hours` past the opening's sun, as it stands, and draws. */
    readonly setTime: (hours: number) => void;
    /** Turns the eye to `heading`, resolving as `setHeight` does. */
    readonly turnTo: (heading: number) => Promise<void>;
    /** Raises the view `look` radians above its height's pitch, resolving as `setHeight` does. */
    readonly lookTo: (look: number) => Promise<void>;
    /** Ms the worker took to build the current world's field; throws until it lands. */
    readonly buildMs: () => number;
    /**
     * Rebuilds the scene on world `world`: every tile held or in flight is
     * dropped and refilled from the new field, the eye left where it is.
     */
    readonly setWorld: (world: string) => void;
    /** Puts the eye in `pose` and the clock at its hour, the opening's when it names none. */
    readonly placeAt: (pose: Pose) => void;
    /** Where the eye stands now, in the world on screen; throws until ready. */
    readonly where: () => Where;
    /** The drawn frames' pace; none before the first frame, nor under play. */
    readonly pace: () => Pace | undefined;
    /** What the last frame cost the GPU's queue, where the look on screen counts it. */
    readonly counts: () => Readonly<FrameCounts> | undefined;
    /** Whether every tile the view now selects is drawn; false until ready. */
    readonly whole: () => boolean;
    /** The look on screen. */
    readonly look: () => Look;
    /** The costs the full looks leave out now. */
    readonly without: () => ReadonlySet<Without>;
    /** Leaves `costs` out of the full looks from the next frame, and puts back every other. */
    readonly setWithout: (costs: ReadonlySet<Without>) => void;
  };

export type MountIslandSceneParams = WithOnError &
  LookTold & {
    /** The world number the scene opens on. */
    world: string;
    /** Where the eye opens, when not at the world's opening. */
    pose: Pose | undefined;
    play: boolean;
    /** A streaming host keeps the Real canvas for the whole connection. */
    flight?: {
      /** The picture's, which is 16:9 whatever the window is. */
      height: number;
      controls: EyeControls & { readonly time: TimeKeys };
      canRender: () => boolean;
      /** Copy the finished canvas before WebGPU presents and clears it. */
      capture: () => void;
    };
    /** The costs the full looks leave out from the start: `?without=`'s. */
    without: ReadonlySet<Without>;
    /** Told each time a look hint is shown or goes; never under play. */
    onLookHint: (showing: HintShowing | undefined) => void;
  };
