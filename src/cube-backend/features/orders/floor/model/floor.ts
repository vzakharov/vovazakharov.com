import type { Ending } from '@/kernel/shared/typings';

import type {
  CarriedSheet,
  Command,
  Denial,
  Inked,
  Location,
  News,
} from '@/cube/shared/backend-protocol';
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
  type RestroomPace,
  restroomPace,
  type Room,
  roomAt,
  type Setting,
  settingOf,
  straightSteps,
  traits,
} from '@/cube/entities/world';

import type { Seals } from '@/cube-backend/shared/cubon-seals';
import type {
  OpenLedger,
  Place,
  WithPlace,
} from '@/cube-backend/entities/ledger';

/**
 * A tax on turning up somewhere: whether the next `climbs` for it, where its
 * player may go back to instead, and whether it `isWaived`, never to be taken.
 */
export type Tax = {
  levy: Levy;
  climbs: boolean;
  back: Place;
  isWaived?: boolean;
};

/** A tax that falls due at `epochMs`. */
export type Due = Tax & AtEpoch;

/** What holds in this world whatever players do. */
export type Rules = {
  /** What lay in `setting`'s room for the taking when the world was made. */
  lyingIn: (setting: Setting) => Find | null;
  /** What pen did. */
  penIn: (setting: Setting) => LyingPen | null;
  /** Whether this is a world to try things in: cubles are given for the asking. */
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

/** What a cubon comes to, as an order meets with it. */
export type Redeemable = {
  /** What a sheet is drawn on with, by whoever carries `pens`. */
  pensFor: (sheet: CarriedSheet, pens: readonly Inked[]) => readonly Inked[];
  /** What it costs to pin a sheet up on floor `n`; null where it may not be. */
  pinPriceOf: (sheet: CarriedSheet, n: number) => number | null;
  /** The restroom whoever redeems the cubon of ID `cubon` is brought to, one that is not taken, by its key. */
  restroomOf: (cubon: string, isTaken: (restroom: string) => boolean) => Room;
  /** Where in the restroom of `setting` they stand then. */
  stallIn: (setting: Setting) => Location;
};

/** Where players are, and how one gets to be elsewhere. */
export type Placing = {
  placeNow: (account: string) => Place | null;
  /** Has a player be at a pose they came to by no way that could be followed there. */
  carry: (account: string, pose: Location) => void;
};

/** Something to tell a browser of without a word of what: the addresses it goes to, and when it is no longer worth showing, in milliseconds since the epoch. */
export type Push = Ending & { endpoints: readonly string[] };

/** The world as an order finds it, and what it may do there. */
export type Floor = Rules &
  Stirring &
  Redeemable &
  Placing &
  WithAltered &
  OpenLedger & {
    /** Tells every page of a player's once what is being done has held. */
    tell: (account: string, news: News) => void;
    /** Sends a push once what is being done has held. */
    push: (push: Push) => void;
    /** The match each account struck last: the box it came out of, and when. */
    struck: Map<string, AtEpoch & { box: string }>;
    /** What each account is to pay for where it has turned up. */
    owed: Map<string, Due>;
    seals: Seals;
  };

/** How long past its end a thing still counts, in seconds, to allow for the wire. */
export const WIRE_S = 5;

/**
 * Where somebody is, and, where they signed in with their page already there,
 * `was`: where they had been before that, null once they walk on.
 */
export type WithPast = WithPlace & { was: Place | null };

/** A signed-in player, at a moment in milliseconds since the epoch. */
export type Somebody = AtEpoch & { account: string };

/** Who gives an order, from where, and when. */
export type Orderer = WithPast & Somebody;

/** What an order to `Do` says it is about. */
export type About<Do extends Command['do']> = Extract<Command, { do: Do }>;

/** What an order comes to: null once done, or what it had made for whoever gave it; denied, it has changed nothing. */
export type Answered =
  | Denial
  | { claim: string }
  | { room: string; creature?: string }
  | null;

/**
 * An order with all that must be hashed for it known, so that checking it and
 * carrying it out is one synchronous run, which no other order comes between.
 */
export type Ready = (orderer: Orderer) => Answered;

export const rolled = maze(planted);
export const doored = mazeDoored(rolled);
const rolledTraits = traits(planted.seed);

export const settingAt = async (room: Room): Promise<Setting> =>
  settingOf(doored, rolledTraits, room, (await holesOf(planted, [room]))(room));

/** How the clock of the restroom `room` runs. */
export const paceIn = (room: Room): RestroomPace =>
  restroomPace(room, rolledTraits.room.at(room).grain);

/** Whether a body at `at` stands in `room` or one that shares a wall with it. */
export function isBy(at: WithPlace['at'], room: Room): boolean {
  if (at === null || at.ashore) return false;
  const stood = roomAt(at.pose.room);
  return stood.n === room.n && straightSteps(stood, room) <= 1n;
}
