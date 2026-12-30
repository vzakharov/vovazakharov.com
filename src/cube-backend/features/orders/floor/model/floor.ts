import type { Denial, Location, News } from '@/cube/shared/backend-protocol';
import type { AtEpoch, Counted } from '@/cube/shared/lib/clock';
import type { Meddled, WithAltered } from '@/cube/entities/ledger';
import {
  type Find,
  holesOf,
  type Levy,
  type LyingPen,
  maze,
  mazeDoored,
  planted,
  type Room,
  roomAt,
  type Setting,
  settingOf,
  straightSteps,
  traits,
} from '@/cube/entities/world';

import type {
  OpenLedger,
  Place,
  WithPlace,
} from '@/cube-backend/entities/ledger';

/** A tax that falls due at `epochMs`: whether the next `climbs` for it, and where its player may go back to instead. */
export type Due = AtEpoch & { levy: Levy; climbs: boolean; back: Place };

/** What holds in this world whatever players do. */
export type Rules = {
  /** What lay in `setting`'s room for the taking when the world was made. */
  lyingIn: (setting: Setting) => Find | null;
  /** What pen did. */
  penIn: (setting: Setting) => LyingPen | null;
  /** Whether this is a world to try things in: cubles are given for the asking, and copies of other worlds' drawings hang. */
  isPreview: boolean;
};

/** What goes on in the rooms by itself, as an order meets with it. */
export type Stirring = {
  /** The sheet of paper loose in `setting`'s room of floor `n` at `now`, in seconds since the epoch, once `sheets` were picked up. */
  sheetIn: (
    setting: Setting,
    n: number,
    now: number,
    sheets: Meddled['sheets'],
  ) => Counted | null;
  /**
   * The call by which an account sets alight, at a moment, the mannequin on its
   * stand in `setting`'s room, `mannequins` having been before; null where none
   * may be.
   */
  lightableIn: (
    setting: Setting,
  ) => (
    epochMs: number,
    mannequins: Meddled['mannequins'],
  ) => ((account: string) => void) | null;
};

/** The world as an order finds it, and what it may do there. */
export type Floor = Rules &
  Stirring &
  WithAltered &
  OpenLedger & {
    /** Tells every page of a player's once what is being done has held. */
    tell: (account: string, news: News) => void;
    /** Has a player be at a pose they came to by no way that could be followed there. */
    carry: (account: string, pose: Location) => void;
    /** The match each account struck last: the box it came out of, and when. */
    struck: Map<string, AtEpoch & { box: string }>;
    /** What each account is to pay for where it has turned up. */
    owed: Map<string, Due>;
  };

/** How long past its end a thing still counts, in seconds, to allow for the wire. */
export const WIRE_S = 5;

/** Who gives an order, from where, and when in milliseconds since the epoch. */
export type Orderer = WithPlace & AtEpoch & { account: string };

/**
 * An order with all that must be hashed for it known, so that checking it and
 * carrying it out is one synchronous run, which no other order comes between.
 * Null once done; denied, it has changed nothing.
 */
export type Ready = (orderer: Orderer) => Denial | null;

export const rolled = maze(planted);
export const doored = mazeDoored(rolled);
const rolledTraits = traits(planted.seed);

export const settingAt = async (room: Room): Promise<Setting> =>
  settingOf(doored, rolledTraits, room, (await holesOf(planted, [room]))(room));

/** Whether a body at `at` stands in `room` or one that shares a wall with it. */
export function isBy(at: WithPlace['at'], room: Room): boolean {
  if (at === null || at.ashore) return false;
  const stood = roomAt(at.pose.room);
  return stood.n === room.n && straightSteps(stood, room) <= 1n;
}
