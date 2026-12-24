import { pick } from '@/kernel/shared/lib/collections';

import type { Asked, Denial } from '@/cube/shared/backend-protocol';
import {
  type Altered,
  chargeFor,
  fineOf,
  pocketed,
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
  isHeldUp,
  type MatchOrder,
  type Player,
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
import { slotKeyOf } from '../lib/slots';
import type { WorldLink } from '../lib/world-link';
import type { Known } from './cube-mesh';

/** Seconds a refusal stays told. */
const REFUSED_FOR = 4;

/** What a press would take or set alight, and why it would not, if anything stands in its way. */
type Offered = Tagged & {
  why: Extract<Denial, 'short' | 'no-box' | 'full'> | null;
};

/** What a press of `player` at `aim` is offered by the world, null where it asks nothing of it. */
function offeredTo(
  { pose: { n }, match }: Player,
  aim: Aim | null,
  purse: Purse | null,
): Offered | null {
  const priced = (tag: Tag): Offered => {
    const isShort = purse !== null && purse.balance < tag.price;
    return { tag, why: isShort ? 'short' : null };
  };
  if (aim?.at === 'mannequin') return priced({ on: 'arson', price: fineOf(n) });
  if (aim?.at !== 'find') return null;
  const { find } = aim;
  const tagged = (count: number): Tag => {
    const price = chargeFor(find, count);
    if (find.isWelcome === true) return { on: 'welcome', price };
    return find.as === 'matchbox'
      ? { on: find.as, price }
      : { on: find.as, price, count };
  };
  const got =
    purse === null ? null : pocketed(purse.matchboxes, find, match?.box);
  return typeof got === 'string'
    ? { tag: tagged(find.matches), why: got }
    : priced(tagged(got?.gained ?? find.matches));
}

/**
 * The hand's dealings with the world of `link`, frame by frame: what lies and
 * stands around it to put itself to, whether a press may, the one question an
 * act asks, its answer, the matchbox that is out, the match that is struck, and
 * what to show. `show` hears of that only when it changes, and `signIn` of a
 * press that takes an account, by a player without one.
 */
export function worldHand(
  link: WorldLink,
  show: (prompt: MatchesPrompt | null) => void,
  signIn: () => void,
) {
  /** The rooms whose find this hand has, which the world may yet have to say. */
  let granted: ReadonlySet<string> = new Set();
  let merged: { of: Altered; own: string; whole: Altered } | null = null;
  /** The question the act under way has put to the world, and its answer. */
  let question: { told: Told | null } | null = null;
  let refused: { why: Refusal; until: number } | null = null;
  let shown = 'null';
  /** What the hand was last shown to be offered. */
  let offered: Offered | null = null;
  /** What is to become of the matchbox, which the next frame hears. */
  let order: MatchOrder | null = null;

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

  /** Puts the question of an act that `does` something in `room`. */
  const askFor = (does: 'take' | 'light', { pose, match }: Player): void => {
    const asked: { told: Told | null } = { told: null };
    question = asked;
    const room = roomKey(pose);
    const box = match?.box;
    if (does === 'light' && box === undefined) {
      throw new Error('A mannequin is lit with no match in the hand');
    }
    const put: Asked =
      does === 'light' && box !== undefined
        ? { do: 'light', room, box }
        : { do: 'take', room, into: box };
    ask(put, (why) => {
      if (why === null && does === 'take') {
        granted = new Set([...granted, room]);
      }
      asked.told = why === null ? 'done' : 'refused';
    });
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
    const key = slotKeyOf(boxes(), match.box);
    if (isHeldUp(match)) return { says: 'strike', key };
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
      return {
        find: taken.has(roomKey(room)) ? null : lyingIn(room),
        chest:
          setting === null
            ? null
            : mannequinMet({ setting, epochNow, portalNear, mannequins }, pose),
      };
    },
    /**
     * Whether a press of `player` at `aim` goes ahead. One that something
     * stands in the way of stops there, its line saying why already; where
     * there is no purse to charge, a player without an account is asked to sign
     * in, and one with it is told that the world is out of reach. A press that
     * asks a match of an empty box goes ahead, to find it so.
     */
    press: (aim: Aim | null, player: Player): boolean => {
      const purse = link.purse();
      const asked = offeredTo(player, aim, purse);
      if (asked === null) {
        const { match } = player;
        if (aim === null && match?.state === 'empty' && isHeldUp(match)) {
          refuse('empty');
        }
        return true;
      }
      if (purse !== null) return asked.why === null;
      if (link.isSignedIn()) refuse('away');
      else signIn();
      return false;
    },
    /** Has the matchbox in the hands, or another, do `next`. */
    order: command,
    /** Has the matchbox of key `slot` come out, or go away where it is out. */
    slot: (slot: number): void => {
      const box = boxes()[slot - 1]?.room;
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
        isEmpty: (inHand?.matches ?? 0) === 0,
      };
    },
    /**
     * Asks what `player`'s act waits for, once, and for the match it has just
     * struck, and shows what there is to say of its hand at `aim`.
     */
    follow: (player: Player, aim: Aim | null): void => {
      const { cues, act, match } = player;
      const does = askedOf(player);
      if (does === null) question = null;
      else if (question === null) askFor(does, player);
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
        offered = act === null ? offeredTo(player, aim, link.purse()) : null;
      }
      const line = lineOf(player, aim !== null);
      const tag = offered?.tag ?? null;
      const prompt = line === null && tag === null ? null : { line, tag };
      const next = JSON.stringify(prompt);
      if (next !== shown) show(prompt);
      shown = next;
    },
  };
}
