import { pick } from '@/kernel/shared/lib/collections';

import type { Asked, Denial } from '@/cube/shared/backend-protocol';
import {
  type Altered,
  chargeFor,
  chargeForPen,
  fineOf,
  type Held,
  pinPriceOf,
  pocketed,
  type Purse,
  type Room,
  roomKey,
  sheetPriceOf,
  type Vec3,
} from '@/cube/entities/world';
import { isInStall } from '@/cube/features/decor';
import { mannequinMet, sheetIn } from '@/cube/features/happenings';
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
  Drawable,
  Line,
  MatchesPrompt,
  Refusal,
  Tag,
  Tagged,
} from '../lib/matches-prompt';
import { keyed, slotKeyOf, successorOf } from '../lib/slots';
import type { WorldLink } from '../lib/world-link';
import type { Known } from './cube-mesh';
import type { Handed } from './walk-contract';

/** Seconds what came of an act stays told. */
const SAID_FOR = 4;

/** What a press would take or pin, or a match set alight, and why it would not, if anything stands in its way. */
type Offered = Tagged & {
  why: Extract<
    Denial,
    'short' | 'no-box' | 'full' | 'has-sheet' | 'no-sheet'
  > | null;
};

/** What the hand has the page do; `show` hears of a prompt at the first frame, and then only when it changes. */
type Handing = Handed & { show: (prompt: MatchesPrompt | null) => void };

/** What a hand picks up to draw with. */
type Pickable = Extract<Asked, { do: 'pick' }>['what'];

const roomOf = ({ n, x, y }: Room): Room => ({ n, x, y });

/** What whoever has just picked something up, and has `held`, is to do next. */
const drawable = ({ sheet, pens }: Held): Drawable =>
  sheet === null ? 'needs-sheet' : pens.length === 0 ? 'needs-pen' : 'draw';

/** What `player`'s hands, `at` what they are, are offered by the world, null where they ask nothing of it. */
function offeredTo(
  { pose: { n } }: Player,
  { aim, target }: Pressed,
  purse: Purse | null,
): Offered | null {
  const priced = (tag: Tag): Offered => {
    const isShort = purse !== null && purse.balance < tag.price;
    return { tag, why: isShort ? 'short' : null };
  };
  if (target !== null) return priced({ on: 'arson', price: fineOf(n) });
  if (aim?.at === 'sheet') {
    const tag: Tag = { on: 'sheet', price: sheetPriceOf(n) };
    const isHeld = purse !== null && purse.sheet !== null;
    return isHeld ? { tag, why: 'has-sheet' } : priced(tag);
  }
  if (aim?.at === 'pen') {
    const { pen } = aim;
    const on = pen.isWelcome === true ? 'first-pen' : 'pen';
    return priced({ on, price: chargeForPen(pen) });
  }
  if (aim?.at === 'pin') {
    const tag: Tag = { on: 'pin', price: pinPriceOf(n) };
    const isBare = purse !== null && purse.sheet === null;
    return isBare ? { tag, why: 'no-sheet' } : priced(tag);
  }
  if (aim?.at !== 'find') return null;
  const { find } = aim;
  const tagged = (count: number): Tag => ({
    on:
      find.isWelcome === true
        ? 'welcome'
        : find.as === 'matchbox'
          ? 'matchbox'
          : 'match',
    price: chargeFor(find, count),
  });
  const got = purse === null ? null : pocketed(purse.matchboxes, find);
  return typeof got === 'string'
    ? { tag: tagged(find.matches), why: got }
    : priced(tagged(got?.gained ?? find.matches));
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
 * act asks, its answer, the paper and the pens it picks up, the matchbox that
 * is out, the match that is struck, and what to show.
 */
export function worldHand(link: WorldLink, { show, signIn, jot }: Handing) {
  /** The rooms whose find this hand has, which the world may yet have to say. */
  let granted: ReadonlySet<string> = new Set();
  let merged: { of: Altered; own: string; whole: Altered } | null = null;
  /** The rooms whose find it has asked for and not been told of. */
  const awaited = new Set<string>();
  /** What it has asked to pick up and not been told of. */
  const picking = new Set<Pickable>();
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

  const tell = (prompt: MatchesPrompt | null): void => {
    const next = JSON.stringify(prompt);
    if (next !== shown) show(prompt);
    shown = next;
  };

  const boxes = () => link.purse()?.matchboxes ?? [];

  const altered = (): Altered => {
    const world = link.altered();
    // A gift is gone for whoever has it, and the world says so of no room.
    const own = [...granted, ...boxes().map(({ room }) => room)];
    const ownPens = (link.purse()?.pens ?? []).map(({ room }) => room);
    if (own.length + ownPens.length === 0) return world;
    const key = `${own.join(' ')}|${ownPens.join(' ')}`;
    if (merged?.of !== world || merged.own !== key) {
      const taken = new Set([...world.taken, ...own]);
      const pens = new Set([...world.pens, ...ownPens]);
      merged = { of: world, own: key, whole: { ...world, taken, pens } };
    }
    return merged.whole;
  };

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

  /** Puts `what` lies in `room` into the pocket, and says what is next. */
  const pickUp = (what: Pickable, room: Room): void => {
    picking.add(what);
    ask({ do: 'pick', what, room: roomKey(room) }, (why) => {
      picking.delete(what);
      const held = link.purse();
      if (why === null && held !== null) say({ says: drawable(held) });
    });
  };

  /**
   * Whether `player`'s hands go ahead with what they are `at`. What something
   * stands in the way of stops there, its line saying why already; where there
   * is no purse to charge, a player without an account is asked to sign in,
   * and one with it is told that the world is out of reach.
   */
  const goesAhead = (at: Pressed, player: Player): boolean => {
    const purse = link.purse();
    const asked = offeredTo(player, at, purse);
    if (asked === null) return true;
    if (purse !== null) return asked.why === null;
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
      const isGone = taken.has(key) || awaited.has(key);
      const spot = drawings.has(key) ? null : pinIn(room);
      return {
        find: isGone ? null : lyingIn(room),
        pen: pens.has(key) || picking.has('pen') ? null : penIn(room),
        chest:
          setting === null || match === null
            ? null
            : mannequinMet({ setting, epochNow, portalNear, mannequins }, pose),
        sheet:
          setting === null || picking.has('sheet')
            ? null
            : (sheetIn(setting, room.n, epochNow, sheets)?.at ?? null),
        pin: spot !== null && isInStall(spot, pose) ? spot : null,
      };
    },
    /**
     * Whether a press of `player` at `aim` goes ahead, as `goesAhead` has it.
     * One at a sheet of paper or a pen picks it up, and one at the place for a
     * drawing has the player's own put before them, neither being a body's to
     * act out.
     */
    press: (aim: Aim | null, player: Player): boolean => {
      if (!goesAhead({ aim, target: null }, player)) return false;
      const { pose } = player;
      if (aim?.at === 'sheet' || aim?.at === 'pen') pickUp(aim.at, pose);
      if (aim?.at === 'pin') jot(roomOf(pose));
      return true;
    },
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
      if (said !== null && performance.now() > said.until) said = null;
      // The arson's stays up until its act is over.
      if (act?.act !== 'lighting') {
        offered = act === null ? offeredTo(player, at, link.purse()) : null;
      }
      const line = lineOf(player, at.aim !== null);
      const tag = offered?.tag ?? null;
      tell(line === null && tag === null ? null : { line, tag });
    },
    /** Shows nothing, for a body with no hands before it: one outdoors. */
    rest: (): void => {
      tell(null);
    },
  };
}
