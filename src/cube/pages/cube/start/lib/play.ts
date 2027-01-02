import type { Readying } from '@/kernel/shared/typings';

import type { Laddered } from '@/cube/entities/island';
import type { Held } from '@/cube/entities/ledger';
import type {
  Ajar,
  InRoomOf,
  Outside,
  Pose,
  Quad,
} from '@/cube/entities/world';
import type { Firelight } from '@/cube/features/happenings';
import type { WithDrawing, WithPrinted } from '@/cube/features/paper';
import type { HeldSheet } from '@/cube/features/player';
import type { Inked } from '@/cube/features/talk';

import type { HandLit, OutsideLens } from '../../lens';
import type { MatchesPrompt } from '../../matches';
import type { StagedPin } from '../../pinned';

/** The query that opens `/cube` for a script: no input, the hook installed. */
export const PLAY_QUERY = 'play';

/** The global the hook is installed under. */
export const PLAY_HOOK = '__cubePlay';

/**
 * The instant a script's page is stopped at, so two runs shoot the same
 * frames: noon UTC on the day the cube was planted.
 */
export const PLAY_INSTANT = Date.UTC(2026, 10, 1, 12);

/** What a script puts in the rooms until its next call. */
type Among = {
  /** Quads, each in its own room's frame. */
  moving?: readonly Quad[];
  /** Ink, each line in its own room's frame. */
  ink?: readonly Inked[];
};

/**
 * What a script sets beside a pose: an eye on floor 1 given a `lens` sees
 * through it in its floor's place, which is how a frame is shot as an eye
 * still used to daylight sees the room; the room whose pill is `taken` off its
 * shelf; the rooms, by `roomKey`, `emptied` of what lies in them; the `door` the
 * body holds open, its leaf as it stands; the `handLight` of the flame in its
 * hand; the `sheet` in its hands; the one `pinned` up in a restroom; how
 * `absorbed` by a machine's game it is; and how far off the arcade machines are
 * on.
 */
export type InsideSet = Among &
  AtHand & {
    lens?: OutsideLens;
    /** The fires lighting the rooms. */
    fires?: readonly Firelight[];
    taken?: InRoomOf | null;
    emptied?: readonly string[];
    pinned?: StagedPin;
    /** How absorbed the player is; as they are, where none is given. */
    absorbed?: number | null;
    /** How many metres off the eye the arcade machines are on; everywhere, where none is given. */
    liveWithin?: number;
  };

/** The door the body holds open, its leaf as it stands, if any. */
type HeldOpen = { door?: Ajar | null };

/** The sheet of paper in the hands, and what is drawn or printed on it. */
export type SheetInHands = HeldSheet & WithDrawing & Partial<WithPrinted>;

/** What the body has in hand: the door it holds open, the flame it sees by, and its sheet of paper. */
export type AtHand = HeldOpen &
  Partial<HandLit> & { sheet?: SheetInHands | null };

/**
 * What a script sets beside an outside eye, every quad of its `moving` in the
 * frame of floor 1's room, which reaches past its walls as far as the island
 * does: whether the ladder has gone, and the body that casts a shadow.
 */
export type OutsideSet = Among & Laddered;

/** The scene's half of the hook. */
export type ScenePlay = Readying & {
  /**
   * Puts the eye at `pose`, with `among` set until the next call; resolves
   * once a frame of it is on screen.
   */
  setPose: (pose: Pose, among?: InsideSet) => Promise<void>;
  /**
   * Puts the eye outside the cube at `eye`, seeing through `lens` —
   * `OUTSIDE_LENS` where none is given — until the next `setPose`, with
   * `among` set until the next call; resolves once a frame of it is on
   * screen.
   */
  setEye: (
    eye: Outside,
    lens?: OutsideLens,
    among?: OutsideSet,
  ) => Promise<void>;
  /** The adapter's vendor and architecture, as WebGPU reports them. */
  adapter: () => string;
};

/** What `/cube?play` lets a script do, each call awaited to its end. */
export type CubePlayHook = ScenePlay & {
  /**
   * Presses E, as the keyboard would: a sign in reach opens its offer.
   * Resolves once a frame has read the press.
   */
  press: () => Promise<void>;
  /**
   * Shows the pill's line `prompt` in the page's hint, or none; resolves once
   * the page has drawn it.
   */
  setPill: (prompt: 'take' | 'ask' | null) => Promise<void>;
  /** Shows the matches' line `prompt`, or none, as `setPill` does the pill's. */
  setMatches: (prompt: MatchesPrompt | null) => Promise<void>;
  /** Opens the inventory of a player who has `held`; resolves once it is drawn. */
  openInventory: (held: Held | null) => Promise<void>;
  /**
   * Shows the row of matchboxes of a player who has `held`, the one found in
   * the room `out` in their hands, and on a touch screen its buttons; resolves
   * once they are drawn.
   */
  carry: (carried: { held: Held | null; out: string | null }) => Promise<void>;
  /**
   * Stops the clock at `ms` since the epoch, so every frame from the next is
   * of that instant. A script's page opens stopped at `PLAY_INSTANT`.
   */
  setClock: (ms: number) => void;
};
