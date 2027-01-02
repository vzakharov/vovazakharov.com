import { pick } from '@/kernel/shared/lib/collections';

import {
  type Asked,
  commandSchema,
  type Cubon,
  type Denial,
  type Filming,
  heardSchema,
  type Hearing,
  type Ledger,
  type Location,
  type Movement,
  type News,
  type Presence,
  type Seated,
  type Seating,
  type Taken,
  type Talked,
  type Talking,
  unsounded,
} from '@/cube/shared/backend-protocol';
import { hearWorldClock } from '@/cube/shared/lib/world-clock';
import type { Identity } from '@/cube/entities/player';

import {
  dueIn,
  lastSeq,
  signedOut,
  telling,
  type Told,
  toldFrom,
} from '../lib/told';
import type { WorldLink } from './world-link';
import { worldSocket } from './world-socket';

/** Whoever is signed in on this page, and what becomes of their session. */
type Account = {
  identity: () => Identity | null;
  /** Keeps `session` as the player `id`'s, in place of the one they had. */
  renew: (identity: Identity) => void;
  /** Signs out whoever is signed in by `session`, which is good no more. */
  expire: (session: string) => void;
  subscribe: (told: () => void) => () => void;
};

/** What the world answers to something asked of it: that it is done, or why it is not. */
export type Answer = Extract<News, { news: 'answer' }>;

type Settling = PromiseWithResolvers<Answer>;

/** What a page says and hears of the arcade machines. */
export type Seats = {
  /** Whether word went out of what the player does at a machine. */
  sit: (said: Seating) => boolean;
  /** Calls `seen` with all that is told of machines; answers with the way to stop. */
  onSeated: (seen: (seated: Seated) => void) => () => void;
  /**
   * Counts the times the server forgot what this page watches, films and
   * hears, and where its player sits, to be told it afresh.
   */
  epoch: () => number;
};

/** What a page says and hears of players' talk. */
type Talks = {
  /** Whether word can go out of what the player says: the sound of it does only while somebody hears them. */
  talk: (said: Talking) => boolean;
  /** Calls `heard` with all that others say; answers with the way to stop. */
  onTalked: (heard: (talked: Talked) => void) => () => void;
  /** Whether word went out of whose voices this page has on, by the ids of their bodies: the sound of nobody else comes. */
  hear: (ids: Hearing['hears']) => boolean;
  /** Whether anybody hears what the player says; `onChange` tells of that too. */
  hasHearers: () => boolean;
};

export type WithTold = {
  /** All the world has told, the same object until it tells more. */
  told: () => Told;
};

/** The page's one world: its link, and what carries bodies over it. */
export type World = WorldLink &
  WithTold &
  Seats &
  Talks & {
    /** Keeps the connection up; called every frame of a walk. */
    tend: () => void;
    /**
     * Whether `movement` went out; `onMet` is called once the world has told of
     * everybody in the rooms it watches, unless the connection is lost first.
     */
    move: (movement: Movement, onMet?: () => void) => boolean;
    /** Whether word went out of the rooms the page's pictures show: the world tells of the beings there. */
    film: (rooms: Filming['film']) => boolean;
    /** Where this page's body last said it is; null before it has, and out on the island. */
    standsAt: () => Location | null;
    /** Calls `seen` with every body told of; answers with the way to stop. */
    onPresence: (seen: (presence: Presence) => void) => () => void;
    /** Has the world make a claim on `cubon`, the player's own, for whoever they send it to; throws as `ask` does. */
    share: (cubon: Cubon) => Promise<Answer>;
    /** Has the world say which room the cubon of ID `cubon`, taken from the player and redeemed, is in; throws as `ask` does. */
    follow: (cubon: string) => Promise<Answer>;
    /** The page has said how a cubon taken from the player stands: that is said no more, here or there. */
    takenTold: (taken: Taken) => void;
    /** Has the world take the player, the once, to a creature that came alive out of a drawing of theirs: the one of this name, or the one they were last sent a push about; throws as `ask` does. */
    visit: (creature?: string) => Promise<Answer>;
    /** The page has told the player of a creature: that is told no more, here or there. */
    wokenTold: (creature: string) => void;
    /** The player has watched their death through: it is told of no more, here or there. */
    rise: () => void;
    /** The page has said the day's gift is in. */
    thanked: () => void;
    /** The page has shown what was spent. */
    counted: () => void;
    /** The page has shown what turning up here cost, or never heard whether it did. */
    taxShown: () => void;
    /** Follows the page's account and hides with its tab, until called to stop. */
    attend: () => () => void;
  };

/** Has `one` be among `all` who are told; answers with the way to stop. */
export function heardBy<Hears>(all: Set<Hears>, one: Hears): () => void {
  all.add(one);
  return () => {
    all.delete(one);
  };
}

/** Opens the world for `account`, from what `baked` already says of it. */
export function openWorld(account: Account, baked: Ledger): World {
  let told = toldFrom(baked);
  let epoch = 0;
  let asks = 0;
  /** Whom the last hello was said for. */
  let greeted: string | null = null;
  /** How many deaths have been told of. */
  let deaths = 0;
  /** When the death was that this page watched through last. */
  let watched: number | null = null;
  let away = false;
  let isHeard = false;
  let standsAt: Location | null = null;
  const asked = new Map<number, Settling>();
  const listeners = new Set<() => void>();
  const watchers = new Set<(presence: Presence) => void>();
  const seats = new Set<(seated: Seated) => void>();
  const listening = new Set<(talked: Talked) => void>();

  const socket = worldSocket({
    opened: () => {
      epoch += 1;
      greet();
    },
    heard: (text) => {
      const said = heardSchema.parse(JSON.parse(text));
      if ('news' in said) learn(said);
      else if ('seat' in said) for (const seen of seats) seen(said);
      else if ('talk' in said) for (const each of listening) each(said);
      else if ('isHeard' in said) turnHeard(said.isHeard);
      else for (const seen of watchers) seen(said);
    },
    closed: () => {
      epoch += 1;
      turnHeard(false);
      for (const { reject } of asked.values()) {
        reject(new Error('The world went out of reach'));
      }
      asked.clear();
    },
  });

  const changed = (): void => {
    for (const listener of listeners) listener();
  };
  function tell(next: Told): void {
    if (next === told) return;
    told = next;
    changed();
  }
  function turnHeard(next: boolean): void {
    if (next === isHeard) return;
    isHeard = next;
    changed();
  }

  /** Says `command`, and has what the world answers to it. */
  const answerTo = async (command: Asked): Promise<Answer> => {
    asks += 1;
    const number = asks;
    const said = commandSchema.parse({ ...command, ask: number });
    const settling: Settling = Promise.withResolvers();
    asked.set(number, settling);
    if (!socket.send(said)) {
      asked.delete(number);
      throw new Error('The world is out of reach');
    }
    return settling.promise;
  };

  const ask = async (command: Asked): Promise<Denial | null> => {
    const { denied } = await answerTo(command);
    return denied ?? null;
  };

  const hello = async (): Promise<void> => {
    const identity = account.identity();
    greeted = identity?.id ?? null;
    const before = deaths;
    if (told.player !== greeted) tell(signedOut(told));
    const askedMs = Date.now();
    const { denied, now } = await answerTo({
      do: 'hello',
      since: lastSeq(told.ledger),
      ...(identity !== null && pick(identity, 'session')),
    });
    if (now !== undefined) hearWorldClock(now, askedMs);
    if (denied === 'signed-out' && identity !== null) {
      account.expire(identity.session);
    }
    // A death watched through elsewhere is one this hello was not told of.
    if (deaths === before && told.death !== null)
      tell({ ...told, death: null });
    // Where another account has said its own hello since, that one's answer counts.
    if (!told.isCaughtUp && told.player === (identity?.id ?? null))
      tell({ ...told, isCaughtUp: true });
  };
  /** Says hello; one the connection is lost under is said again on the next. */
  function greet(): void {
    hello().catch(() => {
      greeted = null;
    });
  }

  /**
   * Tells the world the player has risen. Where the connection is lost under
   * it, the next hello tells of the same death, and is told this again.
   */
  function sayRisen(): void {
    ask({ do: 'risen' })
      .then((denied) => {
        // The server took the body out, so it is told of afresh.
        if (denied === null) epoch += 1;
      })
      .catch(() => null);
  }

  /**
   * Tells the world that the page has told its player of something. Where the
   * connection is lost under it, the next hello tells of the same again.
   */
  function sayTold(command: Asked): void {
    ask(command).catch(() => null);
  }

  function learn(news: News): void {
    if (news.news === 'answer') {
      asked.get(news.ask)?.resolve(news);
      asked.delete(news.ask);
      return;
    }
    if (news.news === 'death') {
      deaths += 1;
      if (news.death.at === watched) {
        sayRisen();
        return;
      }
    }
    if (news.news === 'welcome') {
      // An account changed since that hello has said another.
      if (news.player !== greeted) return;
      account.renew({ id: news.player, ...pick(news, 'session') });
    }
    tell(telling(told, news));
  }

  return {
    told: () => told,
    altered: () => told.altered,
    isSignedIn: () => account.identity() !== null,
    purse: () => told.purse,
    owed: () => dueIn(told),
    death: () => told.death,
    ask,
    share: async (cubon) => answerTo({ do: 'share', cubon }),
    follow: async (cubon) => answerTo({ do: 'follow', cubon }),
    takenTold: ({ cubon, isRedeemed }) => {
      tell({
        ...told,
        taken: told.taken.filter((each) => each.cubon !== cubon),
      });
      sayTold({ do: 'heard', cubon, isRedeemed });
    },
    visit: async (creature) =>
      answerTo({ do: 'visit', ...(creature !== undefined && { creature }) }),
    wokenTold: (creature) => {
      tell({ ...told, woken: told.woken.filter((each) => each !== creature) });
      sayTold({ do: 'woke', creature });
    },
    onChange: (listener) => heardBy(listeners, listener),
    tend: () => {
      if (!away) socket.tend();
    },
    move: (movement, onMet) => {
      standsAt = movement.ashore === true ? null : movement.pose;
      if (onMet === undefined) return socket.send(movement);
      asks += 1;
      const isOut = socket.send({ ...movement, ask: asks });
      if (isOut) {
        const settling: Settling = Promise.withResolvers();
        asked.set(asks, settling);
        settling.promise
          .then(() => {
            onMet();
          })
          // Lost with the connection, it is asked again on the next.
          .catch(() => null);
      }
      return isOut;
    },
    film: (film) => socket.send({ film }),
    standsAt: () => standsAt,
    epoch: () => epoch,
    onPresence: (seen) => heardBy(watchers, seen),
    sit: (said) => socket.send(said),
    onSeated: (seen) => heardBy(seats, seen),
    talk: (said) => {
      const out = isHeard ? said : unsounded(said);
      return out === null ? socket.isOpen() : socket.send(out);
    },
    onTalked: (heard) => heardBy(listening, heard),
    hear: (hears) => socket.send({ hears }),
    hasHearers: () => isHeard,
    rise: () => {
      if (told.death === null) return;
      watched = told.death.at;
      tell({ ...told, death: null });
      sayRisen();
    },
    thanked: () => {
      tell({ ...told, gift: null });
    },
    counted: () => {
      tell({ ...told, spent: null });
    },
    taxShown: () => {
      tell({ ...told, tax: null, owed: null });
    },
    attend: () => {
      const stop = account.subscribe(() => {
        const id = account.identity()?.id ?? null;
        if (!socket.isOpen()) {
          // What one player alone was told is not the next one's to see until the world is back.
          if (told.player !== null && told.player !== id) tell(signedOut(told));
        } else if (id !== greeted) greet();
      });
      const turned = (): void => {
        away = document.hidden;
        if (away) socket.leave();
      };
      document.addEventListener('visibilitychange', turned);
      globalThis.addEventListener('pagehide', socket.leave);
      turned();
      return () => {
        stop();
        document.removeEventListener('visibilitychange', turned);
        globalThis.removeEventListener('pagehide', socket.leave);
        socket.leave();
      };
    },
  };
}
