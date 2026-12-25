import { pick } from '@/kernel/shared/lib/collections';

import type { Asked, Denial, Taxed } from '@/cube/shared/backend-protocol';
import {
  type Altered,
  chargeFor,
  fineOf,
  pocketed,
  type Room,
  roomKey,
  type Vec3,
} from '@/cube/entities/world';
import { mannequinMet } from '@/cube/features/happenings';
import {
  type Aim,
  type Answered,
  askedOf,
  boxOut,
  isBurning,
  isReady,
  type MatchOrder,
  type Player,
  type Pressed,
  type Priceable,
  type Told,
} from '@/cube/features/player';

import type {
  Line,
  MatchesPrompt,
  Refusal,
  Tag,
  Tagged,
} from '../lib/matches-prompt';
import { keyed, slotKeyOf, successorOf } from '../lib/slots';
import { taxToo } from '../lib/tax-too';
import type { WorldLink } from '../lib/world-link';
import type { Known } from './cube-mesh';

/** Seconds a refusal stays told. */
const REFUSED_FOR = 4;

/** What a press would take, or a match set alight, and why it would not, if anything stands in its way. */
type Offered = Tagged & {
  why: Extract<Denial, 'short' | 'no-box' | 'full'> | null;
};

/** The tax that a press costing `price` takes as well of the player `link` tells of; null for none. */
const taxWith = ({ owed, purse }: WorldLink, price: number): number | null =>
  taxToo(owed(), purse()?.balance ?? null, price);

/** What the world of `link` offers `player`'s hands, `at` what they are, null where they ask nothing of it. */
function offeredTo(
  link: WorldLink,
  { pose: { n } }: Player,
  { aim, target }: Pressed,
): Offered | null {
  const purse = link.purse();
  const priced = (tag: Exclude<Tag, Taxed>): Offered => {
    const isShort =
      purse !== null && purse.balance < tag.price + (tag.tax ?? 0);
    return { tag, why: isShort ? 'short' : null };
  };
  if (target !== null) {
    // To strike the match takes the tax, so it goes before the fine.
    return priced({ on: 'arson', price: fineOf(n), tax: taxWith(link, 0) });
  }
  if (aim?.at !== 'find') return null;
  const { find } = aim;
  const on =
    find.isWelcome === true
      ? 'welcome'
      : find.as === 'matchbox'
        ? 'matchbox'
        : 'match';
  const got = purse === null ? null : pocketed(purse.matchboxes, find);
  if (typeof got === 'string') {
    const price = chargeFor(find, find.matches);
    return { tag: { on, price, tax: null }, why: got };
  }
  const price = chargeFor(find, got?.gained ?? find.matches);
  return priced({ on, price, tax: taxWith(link, price) });
}

/** The tag of a match `player` would strike, which there is only where that has them pay a tax. */
function strikingTag(link: WorldLink, { act, match }: Player): Tag | null {
  if (act !== null || match === null || !isReady(match)) return null;
  const tax = taxWith(link, 0);
  return tax === null ? null : { on: 'strike', price: 0, tax };
}

/** What `player` waits to be told of, as it is asked of the world; null where it waits for nothing. */
const askedBy = (player: Player): Asked | null => {
  const { pose, match, found } = player;
  const does = askedOf(player);
  if (does === null) return null;
  if (does === 'take' && found !== null) {
    return { do: does, room: roomKey(found.find.room) };
  }
  if (match === null) {
    throw new Error('A mannequin is lit with no match in the hand');
  }
  return { do: 'light', room: roomKey(pose), ...pick(match, 'box') };
};

/**
 * The hand's dealings with the world of `link`, frame by frame: what lies and
 * stands around it to put itself to, whether a press may, the one question an
 * act asks, its answer, the matchbox that is out, the match that is struck, and
 * what to show. `show` hears of that at the first frame and then only when it
 * changes, and `signIn` of a press that takes an account, by a player without
 * one.
 */
export function worldHand(
  link: WorldLink,
  show: (prompt: MatchesPrompt | null) => void,
  signIn: () => void,
) {
  /** The rooms whose find this hand has, which the world may yet have to say. */
  let granted: ReadonlySet<string> = new Set();
  let merged: { of: Altered; own: string; whole: Altered } | null = null;
  /** The rooms whose find it has asked for and not been told of. */
  const awaited = new Set<string>();
  /** The question `player` waits to be told of, by what it is about, and its answer. */
  let question: { about: string; told: Told | null } | null = null;
  let refused: { why: Refusal; until: number } | null = null;
  /** What was last shown; null before the first frame, when what the last walk's hand had is on the page yet. */
  let shown: string | null = null;
  /** What the hand was last shown to be offered. */
  let offered: Offered | null = null;
  /** What is to become of the matchbox, which the next frame hears. */
  let order: MatchOrder | null = null;

  const tell = (prompt: MatchesPrompt | null): void => {
    const next = JSON.stringify(prompt);
    if (next !== shown) show(prompt);
    shown = next;
  };

  const boxes = () => link.purse()?.matchboxes ?? [];

  const altered = (): Altered => {
    const world = link.altered();
    // A welcome is gone for whoever has it, and the world says so of no room.
    const own = [...granted, ...boxes().map(({ room }) => room)];
    if (own.length === 0) return world;
    const key = own.join(' ');
    if (merged?.of !== world || merged.own !== key) {
      const taken = new Set([...world.taken, ...own]);
      merged = { of: world, own: key, whole: { ...world, taken } };
    }
    return merged.whole;
  };

  /** Has the next frame hear `next`, unless it has a match to hear denied. */
  const command = (next: MatchOrder): void => {
    if (order !== 'denied') order = next;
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

  /** Asks what `player` waits to be told of, once. */
  const askFor = (player: Player): void => {
    const put = askedBy(player);
    if (put === null) {
      question = null;
      return;
    }
    const about = JSON.stringify(put);
    if (question?.about === about) return;
    const asked: typeof question = { about, told: null };
    question = asked;
    const taken = put.do === 'take' ? put.room : null;
    if (taken !== null) awaited.add(taken);
    ask(put, (why) => {
      if (taken !== null) {
        awaited.delete(taken);
        if (why === null) granted = new Set([...granted, taken]);
      }
      asked.told = why === null ? 'done' : 'refused';
    });
  };

  /**
   * Whether `player`'s hands go ahead with what they are `at`. What something
   * stands in the way of stops there, its line saying why already; where there
   * is no purse to charge, a player without an account is asked to sign in,
   * and one with it is told that the world is out of reach.
   */
  const goesAhead = (at: Pressed, player: Player): boolean => {
    const asked = offeredTo(link, player, at);
    if (asked === null) return true;
    if (link.purse() !== null) return asked.why === null;
    if (link.isSignedIn()) refuse('away');
    else signIn();
    return false;
  };

  /** What to say of `player`, its hand at what it is `offered`, if anything, or `aimed` at anything else. */
  const lineOf = ({ act, match }: Player, aimed: boolean): Line | null => {
    if (refused !== null) return { says: 'refused', ...pick(refused, 'why') };
    if (act !== null) return null;
    if (offered !== null) {
      const { tag, why } = offered;
      if (why === 'short') return { says: why };
      if (why !== null) return { says: 'refused', why };
      return { says: tag.on === 'arson' ? 'light' : 'take' };
    }
    if (match === null || aimed) return null;
    const key = slotKeyOf(boxes(), match.box, match.box);
    if (isReady(match)) return { says: 'strike', key };
    return isBurning(match) ? { says: 'burn', key } : null;
  };

  return {
    /** The world as this player sees it: what they have just taken is gone. */
    altered,
    /** What the room of `player` offers the hand, of what the world sells or fines. */
    around: (
      { pose, match }: Player,
      { lyingIn, settingOf, portalNear }: Known,
      epochNow: number,
    ): Priceable => {
      const { mannequins, taken } = altered();
      const { n, x, y } = pose;
      const room: Room = { n, x, y };
      const setting = match === null ? null : settingOf(room);
      const isGone = taken.has(roomKey(room)) || awaited.has(roomKey(room));
      return {
        find: isGone ? null : lyingIn(room),
        chest:
          setting === null
            ? null
            : mannequinMet({ setting, epochNow, portalNear, mannequins }, pose),
      };
    },
    /** Whether a press of `player` at `aim` goes ahead, as `goesAhead` has it. */
    press: (aim: Aim | null, player: Player): boolean =>
      goesAhead({ aim, target: null }, player),
    /** Whether `player` firing at `target` goes ahead, as `goesAhead` has it. */
    fire: (target: Vec3 | null, player: Player): boolean =>
      goesAhead({ aim: null, target }, player),
    /** Has the matchbox in the hands, or another, do `next`. */
    order: command,
    /** Has the matchbox of key `slot` come out with `match` in the hands, or go away where it is out. */
    slot: (slot: number, match: Player['match']): void => {
      const box = keyed(boxes(), boxOut(match))[slot - 1]?.room;
      if (box !== undefined) command({ box });
    },
    /** What the world, the keys and the inventory have to say to the next frame of `player`, once. */
    heard: ({ match }: Player): Answered => {
      const next = order;
      order = null;
      const inHand = boxes().find(({ room }) => room === match?.box);
      return {
        told: question?.told ?? null,
        match: next,
        left: inHand?.matches ?? null,
        successor: match === null ? null : successorOf(boxes(), match.box),
      };
    },
    /**
     * Asks what `player` waits for, once, and for the match it has just
     * struck, and shows what there is to say of its hands `at` what they are.
     */
    follow: (player: Player, at: Pressed): void => {
      const { cues, act, match } = player;
      askFor(player);
      const flares = cues.some(
        (cue) => cue.cue === 'match' && cue.does === 'flares',
      );
      if (match !== null && flares) {
        ask({ do: 'strike', ...pick(match, 'box') }, (why) => {
          if (why !== null) order = 'denied';
        });
      }
      if (refused !== null && performance.now() > refused.until) refused = null;
      // The arson's stays up until its act is over.
      if (act?.act !== 'lighting') {
        offered = act === null ? offeredTo(link, player, at) : null;
      }
      const line = lineOf(player, at.aim !== null);
      const tag = offered?.tag ?? strikingTag(link, player);
      tell(line === null && tag === null ? null : { line, tag });
    },
    /** Shows nothing, for a body with no hands before it: one outdoors. */
    rest: (): void => {
      tell(null);
    },
  };
}
