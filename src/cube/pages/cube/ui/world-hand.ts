import {
  type Altered,
  fineOf,
  matchboxPriceOf,
  type Pose,
  type Purse,
  type Room,
  roomKey,
} from '@/cube/entities/world';
import { mannequinFeet, mannequinIn } from '@/cube/features/happenings';
import {
  type Aim,
  type Around,
  askedOf,
  isPoised,
  isStanding,
  type Player,
  type Told,
} from '@/cube/features/player';

import { matchesOf } from '../lib/carried';
import type { MatchesPrompt, Offered, Refusal } from '../lib/matches-prompt';
import type { WorldLink } from '../lib/world-link';
import type { Finds, Known } from './cube-mesh';

/** Seconds a refusal stays told. */
const REFUSED_FOR = 4;

/** The offers a press takes up. */
const ALLOWED: ReadonlySet<Offered['says']> = new Set([
  'take',
  'takeMatch',
  'light',
]);

/** What the hand offers to do at `aim`, on floor `n`, for the player holding `purse`. */
function offered(
  aim: Aim | null,
  n: number,
  purse: Purse | null,
): Offered | null {
  if (aim?.at === 'find') {
    const price = matchboxPriceOf(n);
    if (purse === null) return { says: 'takeOut', price };
    const short = purse.balance < price;
    if (aim.find.as === 'match') {
      return { says: short ? 'takeMatchShort' : 'takeMatch', price };
    }
    return { says: short ? 'takeShort' : 'take', price };
  }
  if (aim?.at === 'mannequin') {
    const price = fineOf(n);
    const short = purse === null || purse.balance < price;
    return { says: short ? 'lightShort' : 'light', price };
  }
  return null;
}

/**
 * The hand's dealings with the world of `link`, frame by frame: what lies and
 * stands around it to put itself to, whether a press may, the one question an
 * act asks, its answer, and the line to show; `show` hears a line only when it
 * changes.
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

  const ask = (does: 'take' | 'light', room: string): void => {
    const asked: { told: Told | null } = { told: null };
    question = asked;
    const answer = (why: Refusal | null): void => {
      if (why === null && does === 'take')
        granted = new Set([...granted, room]);
      asked.told = why === null ? 'done' : 'refused';
      if (why !== null) {
        refused = { why, until: performance.now() + REFUSED_FOR * 1000 };
      }
    };
    link.ask({ do: does, room }).then(answer, () => {
      answer('unreachable');
    });
  };

  return {
    /** The world as this player sees it: what they have just taken is gone. */
    altered,
    /** How what lies about for the taking looks to this player, the same object until it changes. */
    finds,
    /** What the room of `pose` offers the hand, of what the world sells or fines. */
    around: (
      pose: Pose,
      { lyingIn, settingOf }: Known,
      seconds: number,
    ): Omit<Around, 'sign'> => {
      const { mannequins } = altered();
      const { taken, asMatches } = finds();
      const { n, x, y } = pose;
      const room: Room = { n, x, y };
      const hasMatch = (matchesOf(link.purse()) ?? 0) > 0;
      const setting = hasMatch ? settingOf(room) : null;
      const lies = taken.has(roomKey(room)) ? null : lyingIn(room);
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
      const offer = offered(aim, n, link.purse());
      return offer === null || ALLOWED.has(offer.says);
    },
    /** The world's answer to the act under way. */
    told: (): Told | null => question?.told ?? null,
    /** Asks what `player`'s act waits for, once, and shows its line with its hand at `aim`. */
    follow: (player: Player, aim: Aim | null): void => {
      const does = askedOf(player);
      if (does === null) question = null;
      else if (question === null) ask(does, roomKey(player.pose));
      if (refused !== null && performance.now() > refused.until) refused = null;
      const prompt: MatchesPrompt | null = isPoised(player)
        ? { says: 'strike', price: fineOf(player.pose.n) }
        : refused !== null
          ? { says: 'refused', why: refused.why }
          : isStanding(player)
            ? offered(aim, player.pose.n, link.purse())
            : null;
      const next = JSON.stringify(prompt);
      if (next !== shown) show(prompt);
      shown = next;
    },
  };
}
