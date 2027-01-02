import type { Aboard } from '@/cube/shared/backend-protocol';
import { BODY_RADIUS } from '@/cube/shared/lib/body';
import {
  arrivedOn,
  decodeAddress,
  encodeAddress,
  floorsOf,
  groundAt,
  type Hatched,
  outOfWalls,
  planted,
  type Pose,
  type Posed,
  type Standing,
} from '@/cube/entities/world';
import { EYE_HEIGHT, plantedWalls } from '@/cube/features/player';

import type { Sought } from '../../seeking';
import type { Ride } from '../../trains';
import { type Follow, followAddress } from './fragment';
import { PLAY_QUERY } from './play';
import { WOKEN } from './woken-link';

/**
 * The query naming a floor the walk went to by its number rather than through
 * the holes above it, and starts on.
 */
const CHEAT_QUERY = 'cheated_to';

/**
 * The fragment of a walk on the island, past its waking. Its length is no
 * base64url address's, so it never reaches `decodeAddress`.
 */
const AWAKE = 'awake';

/**
 * The fragment of a walk that is on a train, which no address keeps up with:
 * it goes on from where its player is, and is no address's length either.
 */
const RIDING = 'train';

/**
 * Whether a walk starts on the island's shore, `'asleep'` with the waking
 * ahead of it or `'awake'` on its feet past it; and whether it does so for
 * want of the world's word on where its player left, `isUntold`.
 */
export type Ashore = {
  ashore: 'asleep' | 'awake' | null;
  isUntold?: boolean;
};

export type WithHome = {
  /** Whether a walk starts in its player's own room, a death or a trip having brought them there, which they are told. */
  isHome: boolean;
};

/**
 * Where a walk starts, the hatch it landed on its floor through, and whether
 * that hatch was earned, so that the walk's address may be written back. One
 * that starts `ashore` first stands at `pose` once it has climbed in.
 * `isArrival` says that an address led there, no walk or trip before it, which
 * the world may tax. One that `seeks` a creature goes on from wherever that is by
 * the time there is anything to see. One whose player left `aboard` a train
 * `rides` in it, wherever that is by then, once the line is laid.
 */
export type Start = Posed &
  Hatched &
  Ashore &
  Partial<WithHome> & {
    resumable: boolean;
    isArrival?: true;
    seeks?: Sought;
    aboard?: Aboard;
    rides?: Ride;
  };

/** `pose`, out of the corner a slanted wall has closed since somebody last stood there. */
export const walkable = (pose: Pose): Pose =>
  outOfWalls(plantedWalls.slants, pose, BODY_RADIUS);

/** Somebody whole on their feet where `pose` is, or as near it as they can be. */
export function onFeet(pose: Standing): Pose {
  const at = walkable({ ...pose, eyeAbove: EYE_HEIGHT, scale: 1 });
  return { ...at, eyeAbove: EYE_HEIGHT + groundAt(plantedWalls, at) };
}

/** Whether a script opened the page, by the URL. */
export const isScripted = (): boolean =>
  new URLSearchParams(globalThis.location.search).has(PLAY_QUERY);

/**
 * Whether the URL already says where the walk starts — a script's `?play`, a
 * cheat, or any fragment but a push's, which waits for the world's word — so
 * the start menu is passed by.
 */
export const startsItself = (
  query: URLSearchParams,
  fragment: string,
): boolean =>
  query.has(PLAY_QUERY) ||
  query.has(CHEAT_QUERY) ||
  (fragment !== '' && fragment !== WOKEN);

/**
 * Where the page starts. `?cheated_to=` wins over the fragment and starts on
 * that floor with no earned hatch, so nothing is written back; a floor the
 * planted world lacks throws, so the route's error boundary names it.
 * Otherwise `#awake` starts the walk awake on the shore, and any other
 * fragment resumes the address it spells, standing at a person's height, or
 * yields null when it leads nowhere; with neither, a push's or a train's, the
 * walk starts asleep outside the cube, floor 1 ahead of it.
 */
export async function startOf(
  query: URLSearchParams,
  fragment: string,
): Promise<Start | null> {
  const asked = query.get(CHEAT_QUERY);
  if (asked !== null) {
    const n = Number(asked);
    const floors = floorsOf(planted);
    if (!Number.isInteger(n) || n < 1 || n > floors) {
      throw new RangeError(
        `?${CHEAT_QUERY}= takes a floor from 1 to ${floors}`,
      );
    }
    return { pose: arrivedOn(n), hatch: null, resumable: false, ashore: null };
  }
  if (['', AWAKE, WOKEN, RIDING].includes(fragment)) {
    return {
      pose: arrivedOn(1),
      hatch: null,
      resumable: true,
      ashore: fragment === AWAKE ? 'awake' : 'asleep',
    };
  }
  const address = await decodeAddress(planted, fragment);
  if (address === null) return null;
  const { at, ...fallen } = address;
  return {
    pose: onFeet(at),
    ...fallen,
    resumable: true,
    ashore: null,
  };
}

/**
 * Loads the page afresh at its start menu, whatever address started the walk:
 * after signing out, the walk is left with the player who took it.
 */
export const backToMenu = (): void => {
  globalThis.location.assign(globalThis.location.pathname);
};

/**
 * Makes `fragment` the URL's: in place, or, given `push`, as a history entry
 * of its own.
 */
const writeFragment = (fragment: string, push = false): void => {
  globalThis.history[push ? 'pushState' : 'replaceState'](
    null,
    '',
    `#${fragment}`,
  );
};

/**
 * Follows a walk of the planted cube from floor `floor`, fallen as deep as
 * `fallen`, its address written to the URL as `followAddress` hands it.
 */
export const followPlanted = (
  floor: number,
  fallen: Hatched,
  onError: (error: Error) => void,
): Follow =>
  followAddress(
    floor,
    fallen,
    async (address) => encodeAddress(planted, address),
    writeFragment,
    onError,
  );

/** Makes the URL say nothing of where a walk starts, as when the page is first opened. */
export const writeNowhere = (): void => {
  globalThis.history.replaceState(null, '', globalThis.location.pathname);
};

/** Makes the URL say the walk is past its waking. */
export const writeAwake = (): void => {
  writeFragment(AWAKE);
};

/** Makes the URL say the walk is on a train, where it does not yet. */
export const writeRiding = (): void => {
  if (globalThis.location.hash !== `#${RIDING}`) writeFragment(RIDING);
};

/** The URL of a walk that cheated its way to floor `n`. */
const cheatOf = (n: number): string => `?${CHEAT_QUERY}=${String(n)}`;

/**
 * Makes the URL say the walk cheated its way to floor `n`, its fragment
 * dropped: an address is of a floor reached through its holes.
 */
export const writeCheat = (n: number): void => {
  globalThis.history.replaceState(null, '', cheatOf(n));
};

/** `writeCheat` as a new history entry: a cheated walk gone on to floor `n`. */
export const pushCheat = (n: number): void => {
  globalThis.history.pushState(null, '', cheatOf(n));
};
