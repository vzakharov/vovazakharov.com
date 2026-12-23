import type { Death, Location, Presence } from '@/cube/shared/backend-protocol';
import { roomKey, roomNamed } from '@/cube/entities/world';

import type { Watched } from './brain';
import {
  ignited,
  isHomeward,
  isHunting,
  type Lit,
  lookedAt,
  toldOf,
} from './chase';
import { type Course, endOf, sampled, standing } from './course';
import type { Life } from './life';
import { STANDS_OVER } from './pace';
import type { Senses } from './senses';

/** Where beings are kept while the object sleeps, a row each. */
export type Kept = {
  all: () => Life[];
  put: (life: Life) => void;
  drop: (id: string) => void;
};

/** What the world does for its beings. */
export type World = {
  senses: Senses;
  kept: Kept;
  /** Puts a being before whoever watches its room, or takes it away with a null pose. */
  show: (id: string, presence: Presence) => void;
  watched: Watched;
  /** Called with the death of a being's quarry, once. */
  kill: (account: string, death: Death) => void;
  /** Called when a being is a mannequin again, in its own room, for good. */
  settle: (room: string, beat: number) => void;
};

export type Beings = {
  /** Sets a mannequin running at `now`. */
  ignite: (lit: Lit, now: number) => void;
  /** Tells whoever hunts `account` where it is: null is out on the island. */
  whereabouts: (account: string, at: Location | null, now: number) => void;
  /**
   * Brings every being to `now` and shows those in sight. The answer is when
   * to call it next at the latest, null for never. Until then only a page
   * watching other rooms, a player's move or an ignition makes a call due.
   */
  tick: (now: number) => number | null;
};

/** Milliseconds between two looks at a being somebody sees. */
const SEEN_MS = 100;

/** Milliseconds a being that is done waits for its watchers to turn away before it goes home before their eyes. */
const GRACE_MS = 10_000;

/** When a body on `course` first enters a room somebody watches, else when the course ends. */
function dueOn(course: Course, now: number, watched: Watched): number {
  const { n, x, y } = roomNamed(course.room);
  let was = '';
  for (const { t, east, south } of course.marks) {
    const at = course.starts + 1000 * t;
    if (at <= now) continue;
    const key = roomKey({
      n,
      x: x + BigInt(Math.floor(east)),
      y: y + BigInt(Math.floor(south)),
    });
    if (key !== was && watched(key)) return at;
    was = key;
  }
  return endOf(course);
}

/** `life` with nothing left to hunt: it stands a while and goes home. */
const sated = (life: Life, now: number): Life => ({
  ...life,
  being: { state: 'hunting', since: now },
  plan: {
    course: standing(sampled(life.plan.course, now), now, STANDS_OVER),
    then: { do: 'home' },
  },
});

/** The beings of one world, brought back from where they are kept. */
export function beingsOf(world: World): Beings {
  const { senses, kept, show, watched, kill, settle } = world;
  const lives = new Map(kept.all().map((life) => [life.id, life]));
  const shown = new Set<string>();

  const keep = (life: Life): void => {
    lives.set(life.id, life);
    kept.put(life);
  };

  const hide = (id: string): void => {
    if (shown.delete(id)) show(id, { id, pose: null });
  };

  /** Shows `life` where somebody sees it; whether anybody does. */
  const present = ({ id, being, plan }: Life, now: number): boolean => {
    const pose = sampled(plan.course, now);
    if (!watched(pose.room)) {
      hide(id);
      return false;
    }
    shown.add(id);
    show(id, { id, pose, being });
    return true;
  };

  /** One death answers for every fire its player lit that is hunting by then. */
  const died = (account: string, death: Death): void => {
    kill(account, death);
    for (const life of lives.values()) {
      if (life.by === account && isHunting(life)) keep(sated(life, death.at));
    }
  };

  const isHeldFor = ({ id, by }: Life): boolean =>
    [...lives.values()].some(
      (other) =>
        other.id !== id && other.by === by && other.being.state === 'lunging',
    );

  /** Brings `was` to `now`; when it is due again, null once it is gone. */
  const bring = (was: Life, now: number): number | null => {
    const { life, death } = lookedAt(
      was,
      senses,
      now,
      watched,
      isHeldFor(was),
    );
    if (life !== was) keep(life);
    if (death !== null) died(life.by, death);
    const ends = endOf(life.plan.course);
    const isSeen = present(life, now);
    if (isHomeward(life) && ends <= now) {
      if (isSeen && now < ends + GRACE_MS) return now + SEEN_MS;
      hide(life.id);
      lives.delete(life.id);
      kept.drop(life.id);
      settle(life.home.room, life.home.beat);
      return null;
    }
    if (ends <= now) return now;
    return isSeen ? now + SEEN_MS : dueOn(life.plan.course, now, watched);
  };

  return {
    ignite: (lit, now) => {
      keep(ignited(lit, senses, now));
    },
    whereabouts: (account, at) => {
      for (const life of lives.values()) {
        if (life.by !== account || isHomeward(life)) continue;
        const told = toldOf(life, at);
        // A step within a room is not worth a write: a restart loses a stride.
        if (told.quarry?.room === life.quarry?.room) lives.set(life.id, told);
        else keep(told);
      }
    },
    tick: (now) => {
      const due = [...lives.values()]
        .map(({ id }) => {
          const life = lives.get(id);
          return life === undefined ? null : bring(life, now);
        })
        .filter((at) => at !== null);
      return due.length === 0 ? null : Math.min(...due);
    },
  };
}
