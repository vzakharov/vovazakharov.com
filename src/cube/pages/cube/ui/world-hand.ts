import { pick } from '@/kernel/shared/lib/collections';

import type { Asked } from '@/cube/shared/backend-protocol';
import {
  type Altered,
  fineOf,
  matchboxPriceOf,
  type Purse,
  type Room,
  roomKey,
  type Vec3,
} from '@/cube/entities/world';
import { mannequinFeet, mannequinIn } from '@/cube/features/happenings';
import {
  type Aim,
  type Answered,
  askedOf,
  isLit,
  type MatchOrder,
  type Player,
  type Priceable,
  type Told,
} from '@/cube/features/player';

import { matchesOf } from '../lib/carried';
import type { MatchesPrompt, Refusal, Taken } from '../lib/matches-prompt';
import type { WorldLink } from '../lib/world-link';
import type { Finds, Known } from './cube-mesh';

/** Seconds a refusal stays told. */
const REFUSED_FOR = 4;

/** The price of the find at `aim`, on floor `n`, and what a press there does for the player holding `purse`. */
function takingOf(
  aim: Aim | null,
  n: number,
  purse: Purse | null,
): Taken | null {
  if (aim?.at !== 'find') return null;
  const price = matchboxPriceOf(n);
  if (purse === null) return { says: 'takeOut', price };
  const short = purse.balance < price;
  if (aim.find.as === 'match') {
    return { says: short ? 'takeMatchShort' : 'takeMatch', price };
  }
  return { says: short ? 'takeShort' : 'take', price };
}

/** Whether the player holding `purse` can pay `price`. */
const affords = (purse: Purse | null, price: number): boolean =>
  purse !== null && purse.balance >= price;

/**
 * The hand's dealings with the world of `link`, frame by frame: what lies and
 * stands around it to put itself to, whether a press may, the one question an
 * act asks, its answer, the match that is struck, and what to show; `show`
 * hears of that only when it changes.
 */
export function worldHand(
  link: WorldLink,
  show: (prompt: MatchesPrompt | null) => void,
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

  /** Asks `asked` of the world; `answer` hears why not, or null once it is done. */
  const ask = (asked: Asked, answer: (why: Refusal | null) => void): void => {
    const heard = (why: Refusal | null): void => {
      if (why !== null) {
        refused = { why, until: performance.now() + REFUSED_FOR * 1000 };
      }
      answer(why);
    };
    link.ask(asked).then(heard, () => {
      heard('unreachable');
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

  /** What to say of `player`, its hand at `aim` and a mannequin by it at `feet`. */
  const promptOf = (
    { act, match, pose: { n } }: Player,
    aim: Aim | null,
    feet: Vec3 | null,
  ): MatchesPrompt['line'] => {
    if (match?.poised === true) return { says: 'flick' };
    if (refused !== null) return { says: 'refused', ...pick(refused, 'why') };
    if (act !== null) return null;
    const purse = link.purse();
    if (match === null) return takingOf(aim, n, purse);
    if (aim?.at === 'mannequin') {
      return { says: affords(purse, fineOf(n)) ? 'light' : 'lightShort' };
    }
    // Told before it is struck, not after.
    if (
      feet !== null &&
      match.state === 'fresh' &&
      !affords(purse, fineOf(n))
    ) {
      return { says: 'lightShort' };
    }
    return match.state === 'fresh' && !match.away && aim === null
      ? { says: 'strike' }
      : null;
  };

  return {
    /** The world as this player sees it: what they have just taken is gone. */
    altered,
    /** How what lies about for the taking looks to this player, the same object until it changes. */
    finds,
    /** What the room of `player` offers the hand, of what the world sells or fines. */
    around: (
      { pose, match }: Player,
      { lyingIn, settingOf }: Known,
      seconds: number,
    ): Priceable => {
      const { mannequins } = altered();
      const { taken: gone, asMatches } = finds();
      const { n, x, y } = pose;
      const room: Room = { n, x, y };
      const setting = match === null ? null : settingOf(room);
      const lies = gone.has(roomKey(room)) ? null : lyingIn(room);
      const plan =
        setting === null ? null : mannequinIn(setting, n, seconds, mannequins);
      return {
        find:
          lies === null
            ? null
            : { ...lies, as: asMatches ? 'match' : 'matchbox' },
        feet: plan === null ? null : mannequinFeet(plan.chance),
      };
    },
    /** Whether a press at `aim` may go ahead, as far as the player's purse goes. */
    permits: (aim: Aim | null, n: number): boolean => {
      const purse = link.purse();
      if (aim?.at === 'mannequin') return affords(purse, fineOf(n));
      return aim?.at !== 'find' || affords(purse, matchboxPriceOf(n));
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
     * struck, and shows what there is to say of its hand at `aim` and the
     * mannequin by it at `feet`.
     */
    follow: (player: Player, aim: Aim | null, feet: Vec3 | null): void => {
      const { cues, match, pose } = player;
      const does = askedOf(player);
      if (does === null) question = null;
      else if (question === null) askFor(does, roomKey(pose));
      if (cues.some((cue) => cue.cue === 'match' && cue.does === 'flares')) {
        ask({ do: 'strike' }, (why) => {
          if (why !== null) order = 'denied';
        });
      }
      if (refused !== null && performance.now() > refused.until) refused = null;
      const line = promptOf(player, aim, feet);
      const isTagged =
        feet !== null && (isLit(match) || match?.state === 'fresh');
      const fine = isTagged ? fineOf(pose.n) : null;
      const prompt = line === null && fine === null ? null : { line, fine };
      const next = JSON.stringify(prompt);
      if (next !== shown) show(prompt);
      shown = next;
    },
  };
}
