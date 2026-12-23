import { pick } from '@/kernel/shared/lib/collections';

import type { Asked } from '@/cube/shared/backend-protocol';
import {
  type Altered,
  fineOf,
  matchPriceOf,
  type Purse,
  type Room,
  roomKey,
} from '@/cube/entities/world';
import { mannequinMet } from '@/cube/features/happenings';
import {
  type Aim,
  type Answered,
  askedOf,
  isBurning,
  isReady,
  type MatchOrder,
  type Player,
  type Priceable,
  type Told,
} from '@/cube/features/player';

import { matchesOf } from '../lib/carried';
import type { Line, MatchesPrompt, Refusal, Tag } from '../lib/matches-prompt';
import type { WorldLink } from '../lib/world-link';
import type { Finds, Known } from './cube-mesh';

/** Seconds a refusal stays told. */
const REFUSED_FOR = 4;

/** The tag on what a press at `aim` on floor `n` would charge for, null where it is free. */
function tagOf(aim: Aim | null, n: number): Tag | null {
  if (aim?.at === 'mannequin') return { on: 'arson', price: fineOf(n) };
  return aim?.at === 'find'
    ? { on: aim.find.as, price: matchPriceOf(n) }
    : null;
}

/** Whether the player holding `purse` can pay `price`. */
const affords = (purse: Purse, price: number): boolean =>
  purse.balance >= price;

/**
 * The hand's dealings with the world of `link`, frame by frame: what lies and
 * stands around it to put itself to, whether a press may, the one question an
 * act asks, its answer, the match that is struck, and what to show. `show`
 * hears of that only when it changes, and `signIn` of a press that takes an
 * account, by a player without one.
 */
export function worldHand(
  link: WorldLink,
  show: (prompt: MatchesPrompt | null) => void,
  signIn: () => void,
) {
  /** The rooms whose matchbox this hand has, which the world may yet have to say. */
  let granted: ReadonlySet<string> = new Set();
  let merged: {
    of: Altered;
    granted: ReadonlySet<string>;
    whole: Altered;
  } | null = null;
  /** The question the act under way has put to the world, and its answer. */
  let question: { told: Told | null } | null = null;
  let refused: { why: Refusal; until: number } | null = null;
  let shown = 'null';
  /** The tag last shown. */
  let tagged: Tag | null = null;
  /** What is to become of the match, which the next frame hears. */
  let order: MatchOrder | null = null;
  let lying: Finds = { taken: new Set(), asMatches: false };

  const altered = (): Altered => {
    const world = link.altered();
    if (granted.size === 0) return world;
    if (merged?.of !== world || merged.granted !== granted) {
      const taken = new Set([...world.taken, ...granted]);
      merged = { of: world, granted, whole: { ...world, taken } };
    }
    return merged.whole;
  };

  const finds = (): Finds => {
    const { taken } = altered();
    const asMatches = matchesOf(link.purse()) !== null;
    if (lying.taken !== taken || lying.asMatches !== asMatches) {
      lying = { taken, asMatches };
    }
    return lying;
  };

  /** Has the line say `why` for a while. */
  const refuse = (why: Refusal): void => {
    refused = { why, until: performance.now() + REFUSED_FOR * 1000 };
  };

  /** Asks `asked` of the world; `answer` hears why not, or null once it is done. */
  const ask = (asked: Asked, answer: (why: Refusal | null) => void): void => {
    const heard = (why: Refusal | null): void => {
      if (why !== null) refuse(why);
      answer(why);
    };
    link.ask(asked).then(heard, () => {
      heard('away');
    });
  };

  /** Puts the question of an act that `does` something in `room`. */
  const askFor = (does: 'take' | 'light', room: string): void => {
    const asked: { told: Told | null } = { told: null };
    question = asked;
    ask({ do: does, room }, (why) => {
      if (why === null && does === 'take') {
        granted = new Set([...granted, room]);
      }
      asked.told = why === null ? 'done' : 'refused';
    });
  };

  /** What to say of `player`, its hand at what has `tag`, if anything does, or `aimed` at anything else. */
  const lineOf = (
    { act, match }: Player,
    tag: Tag | null,
    aimed: boolean,
  ): Line | null => {
    if (refused !== null) return { says: 'refused', ...pick(refused, 'why') };
    if (act !== null) return null;
    if (tag !== null) {
      const purse = link.purse();
      if (purse !== null && !affords(purse, tag.price)) {
        return { says: 'short' };
      }
      return { says: tag.on === 'arson' ? 'light' : 'take' };
    }
    if (match === null || aimed) return null;
    if (isReady(match)) return { says: 'strike' };
    return isBurning(match) ? { says: 'burn' } : null;
  };

  return {
    /** The world as this player sees it: what they have just taken is gone. */
    altered,
    /** How what lies about for the taking looks to this player, the same object until it changes. */
    finds,
    /** What the room of `player` offers the hand, of what the world sells or fines. */
    around: (
      { pose, match }: Player,
      { lyingIn, settingOf, portalNear }: Known,
      epochNow: number,
    ): Priceable => {
      const { mannequins } = altered();
      const { taken: gone, asMatches } = finds();
      const { n, x, y } = pose;
      const room: Room = { n, x, y };
      const setting = match === null ? null : settingOf(room);
      const lies = gone.has(roomKey(room)) ? null : lyingIn(room);
      return {
        find:
          lies === null
            ? null
            : { ...lies, as: asMatches ? 'match' : 'matchbox' },
        chest:
          setting === null
            ? null
            : mannequinMet({ setting, epochNow, portalNear, mannequins }, pose),
      };
    },
    /**
     * Whether a press at `aim` on floor `n` goes ahead. One the purse does not
     * run to stops there, its line saying why already; where there is no purse
     * to charge, a player without an account is asked to sign in, and one with
     * it is told that the world is out of reach.
     */
    press: (aim: Aim | null, n: number): boolean => {
      const tag = tagOf(aim, n);
      if (tag === null) return true;
      const purse = link.purse();
      if (purse !== null) return affords(purse, tag.price);
      if (link.isSignedIn()) refuse('away');
      else signIn();
      return false;
    },
    /** Has the match in the hands do `next`. */
    order: (next: MatchOrder): void => {
      order = next;
    },
    /** What the world and the inventory have to say to the next frame, once. */
    heard: (): Answered => {
      const match = order;
      order = null;
      return { told: question?.told ?? null, match };
    },
    /**
     * Asks what `player`'s act waits for, once, and for the match it has just
     * struck, and shows what there is to say of its hand at `aim`.
     */
    follow: (player: Player, aim: Aim | null): void => {
      const { cues, act, pose } = player;
      const does = askedOf(player);
      if (does === null) question = null;
      else if (question === null) askFor(does, roomKey(pose));
      if (cues.some((cue) => cue.cue === 'match' && cue.does === 'flares')) {
        ask({ do: 'strike' }, (why) => {
          if (why !== null) order = 'denied';
        });
      }
      if (refused !== null && performance.now() > refused.until) refused = null;
      // The arson's stays up until its act is over.
      if (act?.act !== 'lighting') {
        tagged = act === null ? tagOf(aim, pose.n) : null;
      }
      const line = lineOf(player, tagged, aim !== null);
      const prompt =
        line === null && tagged === null ? null : { line, tag: tagged };
      const next = JSON.stringify(prompt);
      if (next !== shown) show(prompt);
      shown = next;
    },
  };
}
