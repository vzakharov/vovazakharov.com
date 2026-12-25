import { pick } from '@/kernel/shared/lib/collections';

import type { Death, Location, Presence } from '@/cube/shared/backend-protocol';
import { type Room, roomAt } from '@/cube/entities/world';

import {
  type Course,
  type Crossing,
  doorsAt,
  endOf,
  isHomeward,
  isHunting,
  type Life,
  roomUnder,
  sampled,
  type WithSenses,
} from '../../course';
import { hidersOf, type Knowing, type WithSeen } from '../../mind';
import type { Rows } from '../../rows';
import {
  bereft,
  ignited,
  isSettling,
  isUpon,
  type Lit,
  lookedAt,
  released,
  toldOf,
  wardedOff,
} from './chase';

export type WithSettle = {
<<<<<<< HEAD
  /** Called when a being is a mannequin again, in its own `room`, for good, posed as in the act of `beat`. */
=======
  /**
   * Called when a being is a mannequin again, in its own `room`, for good:
   * posed as in the act of `beat`.
   */
>>>>>>> origin/claude/cube-player-traces-8EhGS
  settle: (room: Room, beat: number) => void;
};

/**
 * What the world does for its beings, whatever keeps their rows; players are
 * told of it once the transaction it is done in has held. No revenant's door
 * opens before whoever has its room `seen`.
 */
export type Doing = WithSeen &
  WithSettle & {
    /** Puts a being before whoever watches its room, or takes it away by a null pose. */
    show: (presence: Presence) => void;
    /** Whether anybody is to know of a being in a room: in sight, in a picture or in earshot. */
    watched: (room: string) => boolean;
<<<<<<< HEAD
    /** The presence id of the body of a player who is about, else null. */
=======
    /** The presence id of a player's body, or of the one left standing while they are away; null for neither. */
>>>>>>> origin/claude/cube-player-traces-8EhGS
    bodyOf: (account: string) => string | null;
    /** Whether `room` is one that `account` bought. */
    isOwn: (account: string, room: string) => boolean;
    /** When the match `account` struck last burns out, in milliseconds since the epoch; 0 for none. */
    burnsUntil: (account: string) => number;
    /** Called with the death of a being's quarry, once. */
    kill: (account: string, death: Death) => void;
    /** Called with a player's `sins`, as `Beings` counts them, whenever they change. */
    owes: (account: string, sins: number) => void;
  };

/** Every call runs inside one transaction of the object that `rows` are in. */
export type Beings = {
  /** Sets a mannequin running at `now`. */
  ignite: (lit: Lit, now: number) => void;
  /** Tells whoever hunts `account` where it is; `ashore`, out on the island. */
  whereabouts: (
    account: string,
    at: Location,
    now: number,
    ashore: boolean,
  ) => void;
  /** Tells whoever hunts `account` that it left where it was last told of, and stands there till it is back. */
  parted: (account: string) => void;
  /** Has every being `account` set alight be done with them for good at `now`, forget who they were and make its way home. */
  release: (account: string, now: number) => void;
  /** Whether anything hunts `account` now. */
  isHunted: (account: string) => boolean;
  /** Whether a being stands so near `account` at `now` that a step is the end of them. */
  isStoodBy: (account: string, now: number) => boolean;
  /** How many `account` set alight that have yet to kill them, whatever they are at. */
  sins: (account: string) => number;
  /**
   * Brings every being to `now` and shows those in sight. The answer is when
   * to call it next at the latest, null for never. Until then only a page
   * watching other rooms, a player's move or an ignition makes a call due.
   */
  tick: (now: number) => number | null;
};

/**
 * The beings that choose their ways in one call at the most, and one that
 * chooses a door is the last: that takes a tenth of a second, and whatever
 * else the object does waits for it. The rest choose in the next call, which
 * is due at once.
 */
const CHOOSE = 3;

/** Milliseconds between two looks at a being somebody sees. */
const SEEN_MS = 100;

/** How much longer than a match burns it is feared, since a page that stalls draws it burning on. */
const SHAKEN_MS = 1000;

/** When a body on `course` first enters a room somebody watches, else when the course ends. */
function dueOn(course: Course, now: number, watched: Doing['watched']): number {
  const frame = roomAt(course.room);
  let was = '';
  for (const { t, east, south } of course.marks) {
    const at = course.starts + 1000 * t;
    if (at <= now) continue;
    const key = roomUnder(frame, [east, south]);
    if (key !== was && watched(key)) return at;
    was = key;
  }
  return endOf(course);
}

/** The beings of one world, brought back from `rows`. */
export function beingsOf({
  senses,
  rows,
  show,
  seen,
  watched,
  bodyOf,
  isOwn,
  burnsUntil,
  kill,
  owes,
  settle,
  mayCross = false,
}: Doing & WithSenses & Partial<Crossing> & { rows: Rows }): Beings {
  const read = () => new Map(rows.all().map((life) => [life.id, life]));
  let lives = read();
  const shown = new Set<string>();

  const keep = (life: Life): void => {
    lives.set(life.id, life);
    rows.put(life);
  };

  const hide = (id: string): void => {
    if (shown.delete(id)) show({ id, pose: null });
  };

  /** The presence id of the player `life` hunts, on its floor at `pose`. */
  const preyOf = (life: Life, pose: Location): string | null => {
    const { by, quarry } = life;
    if (!isHunting(life) || by === null || quarry === null) return null;
    return roomAt(quarry.room).n === roomAt(pose.room).n ? bodyOf(by) : null;
  };

  /** Shows `life` where somebody sees it; whether anybody does. */
  const present = (life: Life, now: number): boolean => {
    const { id, being, plan, home } = life;
    const pose = sampled(plan.course, now);
    if (!watched(pose.room)) {
      hide(id);
      return false;
    }
    shown.add(id);
    const prey = preyOf(life, pose);
    const doors = doorsAt(plan, senses.walls, now);
    show({
      id,
      pose,
      being: {
        ...being,
        ...(prey !== null && { prey }),
        ...(doors.length > 0 && { doors }),
        ...(isSettling(life) && {
          back: { since: plan.course.starts, ...pick(home, 'beat') },
        }),
      },
    });
    return true;
  };

  /** What a being reckons with as it chooses its way. */
  const knownTo = ({ id, by }: Life): Knowing => ({
    senses,
    seen,
    mayCross,
    isOwn: (room) => by !== null && isOwn(by, room),
    others: [...lives.values()].filter((other) => other.id !== id),
  });

  const sinsOf = (account: string): number =>
    [...lives.values()].filter(
      (life) => life.by === account && !isHomeward(life),
    ).length;

  /** Only the one that had its quarry is over with them: every other fire of theirs is left to wander. */
  const died = ({ id: killer, by }: Life, death: Death): void => {
    if (by === null) throw new Error('A being killed for nobody');
    kill(by, death);
    for (const life of lives.values()) {
      if (life.by !== by || life.id === killer || isHomeward(life)) continue;
      keep(bereft(life, death.at));
    }
    owes(by, sinsOf(by));
  };

  /** `life` told what keeps it off its quarry at `now`. */
  const warded = (life: Life, now: number, hides = life.hides): Life => {
    const { by, quarry, burns } = life;
    if (by === null || isHomeward(life)) return life;
    const ward = {
      refuge: quarry !== null && isOwn(by, quarry.room),
      // The world forgets a strike when it restarts; the row does not.
      burns: Math.max(burns, burnsUntil(by) + SHAKEN_MS),
      hides,
    };
    return wardedOff(life, ward, now);
  };

  /** Brings `was` to `now`; when it is due again, null once it is gone. */
  const bring = (was: Life, now: number, hides: boolean): number | null => {
    const { life, death } = lookedAt(
      warded(was, now, hides),
      knownTo(was),
      now,
    );
    if (life !== was) keep(life);
    if (death !== null) died(life, death);
    const ends = endOf(life.plan.course);
    if (isSettling(life) && ends <= now) {
      // The mannequin first, so no page is without both.
      settle(roomAt(life.home.room), life.home.beat);
      hide(life.id);
      lives.delete(life.id);
      rows.drop(life.id);
      return null;
    }
    const isSeen = present(life, now);
    // Whoever another has come out for, or hides from, is to hear of it at once.
    if (ends <= now || life.hides !== was.hides) return now;
    return isSeen ? now + SEEN_MS : dueOn(life.plan.course, now, watched);
  };

  let isStale = false;

  /**
   * Does `work`. Where it throws, the transaction it is in is undone, so what
   * is held here is read from the rows again before anything else is done.
   */
  const whole = <Answer>(work: () => Answer): Answer => {
    if (isStale) lives = read();
    isStale = true;
    const answer = work();
    isStale = false;
    return answer;
  };

  return {
    ignite: (lit, now) => {
      whole(() => {
        keep(ignited(lit, now));
        owes(lit.by, sinsOf(lit.by));
      });
    },
    whereabouts: (account, at, now, ashore) => {
      whole(() => {
        for (const life of lives.values()) {
          if (life.by !== account || isHomeward(life)) continue;
          const told = warded(toldOf(life, ashore ? null : at, now), now);
          // A step within a room is not worth a write: a restart loses a stride.
          if (told.quarry?.room === life.quarry?.room) lives.set(life.id, told);
          else keep(told);
        }
      });
    },
    parted: (account) => {
      whole(() => {
        for (const life of lives.values()) {
          if (life.by === account) keep({ ...life, stirred: 0 });
        }
      });
    },
    release: (account, now) => {
      whole(() => {
        for (const life of lives.values()) {
          if (life.by === account) keep(released(life, now));
        }
      });
    },
    isHunted: (account) =>
      whole(() =>
        [...lives.values()].some(
          (life) => life.by === account && isHunting(life),
        ),
      ),
    isStoodBy: (account, now) =>
      whole(() =>
        [...lives.values()].some(
          (life) => life.by === account && isUpon(life, senses, now),
        ),
      ),
    sins: (account) => whole(() => sinsOf(account)),
    tick: (now) =>
      whole(() => {
        let chose = 0;
        const hiders = hidersOf(senses, lives.values(), now);
        const due = [...lives.keys()]
          .map((id) => {
            const life = lives.get(id);
            if (life === undefined) return null;
            if (chose >= CHOOSE) {
              present(life, now);
              return now;
            }
            const at = bring(life, now, hiders.has(id));
            const is = lives.get(id);
            if (is !== undefined && is.legs !== life.legs) {
              chose += is.plan.next.do === 'through' ? CHOOSE : 1;
            }
            return at;
          })
          .filter((at) => at !== null);
        return due.length === 0 ? null : Math.min(...due);
      }),
  };
}
