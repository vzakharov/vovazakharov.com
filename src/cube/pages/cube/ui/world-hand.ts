import { pick } from '@/kernel/shared/lib/collections';

<<<<<<< HEAD
import type { Asked, Denial, Taxed } from '@/cube/shared/backend-protocol';
import {
  type Altered,
  chargeFor,
  fineOf,
  pocketed,
=======
import type { Asked } from '@/cube/shared/backend-protocol';
import {
  type LyingPen,
  ownPen,
>>>>>>> origin/main
  type Room,
  roomKey,
  type Takeable,
  type Vec3,
} from '@/cube/entities/world';
import { isInStall } from '@/cube/features/decor';
import { mannequinMet, sheetIn } from '@/cube/features/happenings';
import type { WorldLink } from '@/cube/features/link';
import {
  type Aim,
  type Answered,
  boxOut,
  isBurning,
  isReady,
  type MatchOrder,
  type Player,
  type Pressed,
  type Priceable,
  type Told,
} from '@/cube/features/player';

import type { Line, MatchesPrompt, Refusal } from '../lib/matches-prompt';
import { askedBy, nextOf, type Offered, offeredTo } from '../lib/offered';
import { ownWorld, thingKey } from '../lib/own-world';
import { keyed, slotKeyOf, successorOf } from '../lib/slots';
<<<<<<< HEAD
import { taxToo } from '../lib/tax-too';
import type { WorldLink } from '../lib/world-link';
=======
>>>>>>> origin/main
import type { Known } from './cube-mesh';
import type { Handed, Ordered } from './walk-contract';
import type { Hanging } from './walk-sheet';

/** Seconds what came of an act stays told. */
const SAID_FOR = 4;

/** What the hand has the page do; `show` hears of a prompt at the first frame, and then only when it changes. */
type Handing = Handed &
  Hanging & { show: (prompt: MatchesPrompt | null) => void };

<<<<<<< HEAD
/** `taxToo` of a press costing `price`, for the player `link` tells of. */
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
=======
/** Leaves the lines of a drawing out of what is written down of a question, which its room tells from others. */
const unlessDrawn = (key: string, value: unknown): unknown =>
  key === 'strokes' ? undefined : value;
>>>>>>> origin/main

const roomOf = ({ n, x, y }: Room): Room => ({ n, x, y });

/**
 * The hand's dealings with the world of `link`, frame by frame: what lies and
 * stands around it to put itself to, whether a press may, the one question an
 * act asks, its answer, what it has taken, the matchbox that is out, the match
 * that is struck, and what to show.
 */
export function worldHand(
  link: WorldLink,
  { show, signIn, jot, drawn, hang }: Handing,
) {
  const { altered, took } = ownWorld(link);
  /** What it has asked for and not been told of, by `thingKey`. */
  const awaited = new Set<string>();
  /** The question `player` waits to be told of, by what it is about, and its answer. */
  let question: { about: string; told: Told | null } | null = null;
  /** What came of its last act, while it is told. */
  let said: { line: Line; until: number } | null = null;
  /** What was last shown; null before the first frame, when what the last walk's hand had is on the page yet. */
  let shown: string | null = null;
  /** What the hand was last shown to be offered. */
  let offered: Offered | null = null;
  /** What is to become of the matchbox, which the next frame hears. */
  let order: MatchOrder | null = null;
  /** The pen to be looked at, which the next frame hears. */
  let penSeen: LyingPen | null = null;

  const tell = (prompt: MatchesPrompt | null): void => {
    const next = JSON.stringify(prompt);
    if (next !== shown) show(prompt);
    shown = next;
  };

  const boxes = () => link.purse()?.matchboxes ?? [];

  /** Has the next frame hear `next`, unless it has a match to hear denied. */
  const command = (next: MatchOrder): void => {
    if (order !== 'denied') order = next;
  };

  /** Has the player be told `line` for a while. */
  const say = (line: Line): void => {
    said = { line, until: performance.now() + SAID_FOR * 1000 };
  };

  const refuse = (why: Refusal): void => {
    say({ says: 'refused', why });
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

  /** Has `find` be the player's, and says what is next to do with it. */
  const take = (find: Takeable): void => {
    took(find);
    const held = link.purse();
    const next = held === null ? null : nextOf(find, held);
    if (next !== null) say({ says: next });
  };

  /** Asks what `player` waits to be told of, once. */
  const askFor = (player: Player): void => {
    const put = askedBy(player, drawn);
    if (put === null) {
      question = null;
      return;
    }
    const about = JSON.stringify(put, unlessDrawn);
    if (question?.about === about) return;
    const asked: typeof question = { about, told: null };
    question = asked;
    const isTaking = put.do === 'take' || put.do === 'pick';
    const find = isTaking ? (player.found?.find ?? null) : null;
    if (find !== null) awaited.add(thingKey(find));
    ask(put, (why) => {
      if (find !== null) {
        awaited.delete(thingKey(find));
        if (why === null) take(find);
      }
      if (put.do === 'pin' && why === null) hang(put.room, put);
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
    const told = said?.line ?? null;
    if (told?.says === 'refused') return told;
    if (act !== null) return null;
    if (offered !== null) {
      const { tag, why } = offered;
      if (why === 'short') return { says: why };
      if (why !== null) return { says: 'refused', why };
      if (tag.on === 'arson') return { says: 'light' };
      return { says: tag.on === 'pin' ? 'pin' : 'take' };
    }
    if (told !== null) return told;
    if (match === null || aimed) return null;
    const key = slotKeyOf(boxes(), match.box, match.box);
    if (isReady(match)) return { says: 'strike', key };
    return isBurning(match) ? { says: 'burn', key } : null;
  };

  return {
    /** The world as this player sees it: what they have just taken is gone. */
    altered,
    /**
     * What the room of `player` offers the hand, of what the world sells or
     * fines: the place for a drawing only from inside its stall, whose
     * partitions a hand would reach through.
     */
    around: (
      { pose, match }: Player,
      { lyingIn, penIn, settingOf, pinIn, portalNear }: Known,
      epochNow: number,
    ): Priceable => {
      const { mannequins, taken, pens, sheets, drawings } = altered();
      const room = roomOf(pose);
      const key = roomKey(room);
      const setting = settingOf(room);
      const spot = drawings.has(key) ? null : pinIn(room);
      const lying = [
        taken.has(key) ? null : lyingIn(room),
        pens.has(key) ? null : penIn(room),
        setting === null ? null : sheetIn(setting, room.n, epochNow, sheets),
      ];
      return {
        finds: lying.flatMap((thing) =>
          thing === null || awaited.has(thingKey(thing)) ? [] : [thing],
        ),
        chest:
          setting === null || match === null
            ? null
            : mannequinMet({ setting, epochNow, portalNear, mannequins }, pose),
        pin: spot !== null && isInStall(spot, pose) ? spot : null,
      };
    },
    /**
     * Whether a press of `player` at `aim` goes ahead, as `goesAhead` has it.
     * One at the place for a drawing has the player's own put before them.
     */
    press: (aim: Aim | null, player: Player): boolean => {
      if (!goesAhead({ aim, target: null }, player)) return false;
      if (aim?.at === 'pin') jot(roomOf(player.pose));
      return true;
    },
    /** Whether `player` firing at `target` goes ahead, as `goesAhead` has it. */
    fire: (target: Vec3 | null, player: Player): boolean =>
      goesAhead({ aim: null, target }, player),
    /** Has `next` done: with the matchbox in the hands, with another, or with a pen. */
    order: (next: Ordered): void => {
      if (typeof next === 'object' && 'pen' in next) penSeen = ownPen(next.pen);
      else command(next);
    },
    /** Has the matchbox of key `slot` come out with `match` in the hands, or go away where it is out. */
    slot: (slot: number, match: Player['match']): void => {
      const box = keyed(boxes(), boxOut(match))[slot - 1]?.room;
      if (box !== undefined) command({ box });
    },
    /** What the world, the keys and the inventory have to say to the next frame of `player`, once. */
    heard: ({ match }: Player): Answered => {
      const next = { match: order, penSeen };
      order = null;
      penSeen = null;
      const inHand = boxes().find(({ room }) => room === match?.box);
      return {
        ...next,
        told: question?.told ?? null,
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
      if (said !== null && performance.now() > said.until) said = null;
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
