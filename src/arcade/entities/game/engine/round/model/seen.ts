import type { WithProgress } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import { TICKS, type WithKind, YOU } from '../../../design';
import {
  lapOf,
  type Nth,
  progressOf,
  rankOf,
  tracedAt,
  turnOf,
} from '../../law';
import {
  AT,
  type Game,
  HEADING,
  HOST,
  HUE,
  kindOf,
  mark,
  METER,
  MX,
  MY,
  real,
  STATUS,
  STUN,
  whole,
  type World,
  X,
  Y,
} from '../../world';
import type { Tallied } from './begin';

/** A body as whoever draws it sees it. */
type BodySeen = Point &
  WithKind & {
    /** Its place in the world, the same for as long as it lives. */
    slot: number;
    /** How it moved in the last tick: between two ticks it is drawn that much short of where it is. */
    movedX: number;
    movedY: number;
    /** Which way it points, one of `HEADINGS`. */
    pointing: number;
    hue: number;
    stunned: boolean;
    /** Whether something takes it along. */
    carried: boolean;
  };

/** Every body in the world, the player's first where it is in. */
export function bodiesSeen(world: World): BodySeen[] {
  const seen: BodySeen[] = [];
  for (let id = 0; id < whole(world, AT.bodies); id += 1) {
    const kind = kindOf(world, id);
    if (kind < 0) continue;
    seen.push({
      slot: id,
      kind,
      x: real(world, id, X),
      y: real(world, id, Y),
      movedX: real(world, id, MX),
      movedY: real(world, id, MY),
      pointing: mark(world, id, HEADING),
      hue: mark(world, id, HUE),
      stunned: mark(world, id, STUN) > 0,
      carried: mark(world, id, HOST) > 0,
    });
  }
  return seen;
}

/** Where the cells of the player's tail are, from the head back. */
export function tailSeen(
  game: Game,
  world: World,
): Array<readonly [number, number]> {
  const tail = whole(world, AT.tail);
  const speed = game.bodies[YOU]?.speed ?? 1;
  return Array.from({ length: tail }, (_, cell) =>
    tracedAt(world, Math.min(255, Math.round(((cell + 1) * TICKS) / speed))),
  );
}

/** What a machine shows of a game besides its board. */
export type Standing = Tallied &
  WithProgress & {
    nthRound: number;
    status: keyof typeof STATUS;
    /** What is left of the meter, from 0 to 1; null where there is none. */
    meter: number | null;
    /** What is left of the time a round may take, from 0 to 1; null where it may take any. */
    time: number | null;
    /** Whether nothing harms the player for now, which is shown by blinking. */
    safe: boolean;
    /** Whether what hunts is scared. */
    scared: boolean;
    /** Which way things fall, in quarter turns from down. */
    fallsTo: number;
    /** Which of an order's bodies is next. */
    next: number;
    /** The player's place among those who vie for the aim; null where nobody does. */
    rank: Nth | null;
    /** Which time round an order the player is on; null where once is all. */
    lap: Nth | null;
  };

const STATUSES = ['playing', 'won', 'lost'] as const;

export function standingOf(game: Game, world: World): Standing {
  const { meter, losses } = game.design;
  const late = losses.find((loss) => loss.when === 'late');
  const tick = whole(world, AT.tick);
  return {
    ticks: tick,
    score: whole(world, AT.score),
    lives: whole(world, AT.lives),
    nthRound: whole(world, AT.round),
    status: STATUSES[whole(world, AT.status)] ?? 'lost',
    progress: progressOf(game, world),
    meter: meter === null ? null : (world.fraction[METER] ?? 0) / meter.full,
    time: late === undefined ? null : Math.max(0, 1 - tick / late.ticks),
    safe: whole(world, AT.safe) > 0,
    scared: whole(world, AT.scared) > 0,
    fallsTo: whole(world, AT.down),
    next: turnOf(game, whole(world, AT.next)),
    rank: rankOf(game, world),
    lap: lapOf(game, world),
  };
}

/** Whether the round is still being played. */
export const isUnderWay = (world: World): boolean =>
  whole(world, AT.status) === STATUS.playing;

/** Gives the world another luck from here on: what one who plays it in their head can only guess. */
export function foresee(world: World, seed: number): void {
  world.whole[AT.seed] = seed;
}
