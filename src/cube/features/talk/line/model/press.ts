import {
  TALK,
  type Talking,
  type Written,
} from '@/cube/shared/backend-protocol';

import { isRest } from './shape';

/** One press of the key as a page is told of it, and when it shows what it was told. */
export type Press = {
  /** When its first frame is shown, in seconds of the page's own clock. */
  shownFrom: number;
  /** The signs of it that may still be in sight, in order. */
  signs: readonly Written[];
  /** The frame of its first sound; null where there has been none. */
  spoke: number | null;
  /** The frame the key was let go in; null while it is held. */
  hushed: number | null;
};

/** What somebody says: the presses of theirs that may still be in sight, the last of them last. */
export type Talk = readonly Press[];

/**
 * How long after its newest sign is told of a press is shown that far, in
 * seconds. A sign is told of within a sixth of a second of its beginning and
 * messages go out twelve times in one: this keeps a line that is fed so from
 * ever running out.
 */
const BEHIND = 0.13;

/** How long past its end anything of a press is in sight, in seconds. */
const LINGERS = 1.2;

/** How long a sign is in sight on the longest line there is, in seconds. */
const LASTS = 5;

const secondsOf = (frame: number): number => frame / TALK.frames;

/** The moment `press` shows at `now`, in seconds since the key went down. */
export const momentOf = ({ shownFrom }: Press, now: number): number =>
  now - shownFrom;

/** The moment the key was let go; never, while it is held. */
export const releasedAt = ({ hushed }: Press): number =>
  hushed === null ? Infinity : secondsOf(hushed);

/** `signs` without those a line has long let go of at `moment`. */
function inSight(signs: readonly Written[], moment: number): Written[] {
  const first = signs.findIndex((_, i) => {
    const next = signs[i + 1];
    return next === undefined || secondsOf(next.at) > moment - LASTS;
  });
  return signs.slice(Math.max(0, first));
}

/** `press` once told of `told` more at `now`. */
function further(press: Press, told: readonly Written[], now: number): Press {
  const [first] = told;
  // A sign that comes too late to be shown from its beginning holds the rest back.
  const late =
    first === undefined
      ? 0
      : Math.max(0, momentOf(press, now) - secondsOf(first.at));
  return {
    ...press,
    shownFrom: press.shownFrom + late,
    signs: inSight([...press.signs, ...told], momentOf(press, now) - late),
    spoke: press.spoke ?? told.find((one) => !isRest(one))?.at ?? null,
  };
}

/** `talk` without the presses nothing is left of at `now`. */
export const lastOf = (talk: Talk, now: number): Talk =>
  talk.filter((press) => momentOf(press, now) < releasedAt(press) + LINGERS);

/** `talk` once whoever talks is heard to say `said` at `now`, in seconds of the page's own clock. */
export function talkAfter(talk: Talk, said: Talking, now: number): Talk {
  const kept = lastOf(talk, now);
  const last = kept.at(-1);
  const isHeld = last?.hushed === null;
  if (said.talk === 'hush') {
    return isHeld ? [...kept.slice(0, -1), { ...last, hushed: said.at }] : kept;
  }
  // Told of its sound alone, a press shows nothing new.
  if (said.signs.length === 0) return kept;
  if (isHeld) return [...kept.slice(0, -1), further(last, said.signs, now)];
  const newest = said.signs.at(-1);
  const begun = {
    shownFrom: now + BEHIND - secondsOf(newest?.at ?? 0),
    signs: [],
    spoke: null,
    hushed: null,
  };
  return [...kept, further(begun, said.signs, now)];
}
