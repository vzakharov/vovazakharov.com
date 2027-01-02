import { sql } from 'drizzle-orm';
import assert from 'node:assert/strict';

import { pick } from '@/kernel/shared/lib/collections';

import { logger } from '@/backend/shared/log';
import { recorder } from '@/backend/shared/log/index.test-only';

import {
  type Asked,
  base64url,
  type Death,
  type Denial,
  FIRST_GIFT,
  type Heard,
  type Inked,
  type News,
  type Presence,
  type Seating,
  type Talking,
} from '@/cube/shared/backend-protocol';
import {
  type Gifted,
  type InRoom,
  type Left,
  priceOf,
  type Room,
  roomKey,
} from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import {
  mannequinIn,
  SHOWER_FLOOR,
  showerIn,
} from '@/cube/features/happenings';

import type { Granting } from '@/cube-backend/shared/cubon-seals';
import { type Bearer, sealed } from '@/cube-backend/shared/session';
import {
  migratedDb,
  type Old,
} from '@/cube-backend/shared/sql/index.test-only';
import type { Tending } from '@/cube-backend/shared/tending';
import { type Beings, type Lit, sensed } from '@/cube-backend/features/beings';
import {
  beingsIn,
  type Reach,
} from '@/cube-backend/features/beings/index.no-browser';
import { settingAt } from '@/cube-backend/features/orders/index.test-only';

import { pushServices } from './push-services.test-kit';
import { World } from './world';

const nothing = (): void => undefined;

const SECRET = 'a-secret-of-at-least-thirty-two-characters';
export const NOON = Date.UTC(2026, 11, 23, 12);

/** A player's public ID. */
export const idOf = (fill: number): string =>
  base64url(new Uint8Array(32).fill(fill));

/** Whom the session of the player of public ID `id` is for. */
const bearerOf = (publicId: string): Bearer => ({
  publicId,
  mark: base64url(new TextEncoder().encode(publicId.slice(0, 32))),
});

/** A room of floor `n`, and a mannequin that stands in it at some time past noon. */
export async function mannequinOn(n: number) {
  const room: Room = { n, x: 3n, y: 3n };
  const setting = await settingAt(room);
  for (let at = NOON; ; at += 60_000) {
    const plan = mannequinIn(setting, n, at / 1000, new Map());
    if (plan !== null) return { room, at, ...pick(plan, 'beat') };
  }
}

/** A pose in the middle of `room`. */
export const within = (room: Room) => ({
  room: roomKey(room),
  u: 0.5,
  v: 0.5,
  eyeAbove: 0.32,
  scale: 1,
  yaw: 0,
});

/** The death of somebody who stood in `room`. */
export const deathIn = (room: Room): Death => ({
  pose: within(room),
  by: within(room),
  at: 5,
});

/** A room with a mannequin to burn, and with a matchbox in it to burn it by, which goes by the room's key. */
export const DEEP: Room = { n: 20, x: 3n, y: 3n };
export const BOX = roomKey(DEEP);
export const take = { do: 'take', room: BOX } as const;
export const strike = { do: 'strike', box: BOX } as const;
export const light = { do: 'light', room: BOX, box: BOX } as const;

/**
 * A page on a socket to the world `join` lets into: all it was `told`, and its
 * way to `ask` for something and hear what came of it.
 */
function pageOn(join: World['join']) {
  const told: Heard[] = [];
  let isOpen = true;
  const { hear: heardBy, close } = join(
    (event) => {
      told.push(event);
    },
    () => {
      isOpen = false;
    },
  );
  let heard = Promise.resolve();
  /** Says `text` once all that was said before it has been acted on, as a socket does. */
  const hear = async (text: string): Promise<void> => {
    const acted = heard.then(async () => heardBy(text));
    heard = acted.catch(nothing);
    return acted;
  };
  const guest = { hear, close };
  /** The news of one kind it was told, in order. */
  const news = <Kind extends News['news']>(kind: Kind) =>
    told.filter(
      (event): event is Extract<News, { news: Kind }> =>
        'news' in event && event.news === kind,
    );
  const purse = () =>
    news('entries')
      .flatMap(({ entries }) => entries)
      .findLast((entry) => entry.about === 'player');
  let asks = 0;
  return {
    ...guest,
    /** Whether the world has left its socket open. */
    isOpen: () => isOpen,
    told,
    news,
    ask: async (asked: Asked): Promise<Denial | null> => {
      asks += 1;
      const own = asks;
      await guest.hear(JSON.stringify({ ...asked, ask: own }));
      const answer = news('answer').find(({ ask }) => ask === own);
      if (answer === undefined) throw new Error('Never answered');
      return answer.denied ?? null;
    },
    stand: async (room: Room, u?: number): Promise<void> =>
      guest.hear(
        JSON.stringify({
          pose: { ...within(room), ...(u !== undefined && { u }) },
        }),
      ),
    /** Watches `room` from where it is, and is told once everybody in it has been told of. */
    watch: async (room: Room): Promise<void> => {
      asks += 1;
      const watched = { pose: within(room), watch: [roomKey(room)], ask: asks };
      await guest.hear(JSON.stringify(watched));
    },
    /** The first movement of a walk begun by the address of `begunIn`, by now in `room`, in its middle or at `spot`. */
    arrive: async (room: Room, begunIn = room, spot?: InRoom): Promise<void> =>
      guest.hear(
        JSON.stringify({
          pose: { ...within(room), ...spot },
          arrived: roomKey(begunIn),
        }),
      ),
    /** Has its player do something at an arcade machine. */
    sit: async (said: Seating): Promise<void> =>
      guest.hear(JSON.stringify(said)),
    /** All it was told of machines. */
    machines: () => told.filter((event) => 'seat' in event),
    /** Has its player say something. */
    say: async (said: Talking): Promise<void> =>
      guest.hear(JSON.stringify(said)),
    /** All it was told others say. */
    talk: () => told.filter((event) => 'talk' in event),
    /** Hears the bodies of these ids from now on. */
    hears: async (...hears: string[]): Promise<void> =>
      guest.hear(JSON.stringify({ hears })),
    /** Whether anybody hears its player, each time it was told. */
    heard: () =>
      told.flatMap((event) => ('isHeard' in event ? [event.isHeard] : [])),
    /** The cubles it was last told it has, and all it carries. */
    balance: () => purse()?.balance,
    matchboxes: () => purse()?.matchboxes,
    pens: () => purse()?.pens,
    sheets: () => purse()?.hauntedSheets,
    cubons: () => purse()?.cubons,
  };
}

export type Page = ReturnType<typeof pageOn>;

/** All `page` was told of bodies, in order. */
export const presences = ({ told }: Page): Presence[] =>
  told.flatMap((event) => ('pose' in event ? [event] : []));

/** The bodies `page` has in sight, by id, as it was last told of each. */
export function inSight(page: Page) {
  const seen = new Map<string, Presence>();
  for (const event of presences(page)) {
    if (event.pose === null) seen.delete(event.id);
    else seen.set(event.id, event);
  }
  return seen;
}

/** Has the player of `page`, who stands in `DEEP`, set its mannequin alight. */
export async function burns(page: Page): Promise<void> {
  await page.ask(take);
  await page.ask(strike);
  assert.equal(await page.ask(light), null);
}

export const BOX_OF_TWO: Left = { as: 'matchbox', matches: 2 };

/** The beings of the world itself, for a `Standing` to be `inhabited` by. */
export const living = beingsIn(sensed(showerIn, SHOWER_FLOOR));

/** Beings that do nothing and hunt nobody. */
export const IDLE: Beings = {
  whereabouts: nothing,
  parted: nothing,
  isHunted: () => false,
  sins: () => 0,
  ignite: nothing,
  release: nothing,
  tick: () => null,
};

type Standing = {
  /** The world of the site itself, no preview's. */
  isLive?: boolean;
  /** The beings in it, in place of ones that only write down what is set alight. */
  inhabited?: (reach: Reach) => Beings;
  /** What lies in each room, in place of a matchbox with two matches. */
  finds?: (room: Room) => Left;
  /** What pen lies in each room, in place of none. */
  pens?: (room: Room) => (Inked & Gifted) | null;
  /** What its SQL held before a migration of it. */
  old?: Old;
};

/** A world's `creatures`, which a test gives it before it wakes again. */
type Made = { creatures: readonly Creature[] };

/**
 * A world over SQL in memory, its clock at noon until moved, a find in
 * every room. `restart` is the object waking with nothing but its SQL.
 */
export function standing({
  isLive = false,
  inhabited,
  finds = () => BOX_OF_TWO,
  pens = () => null,
  old,
}: Standing = {}) {
  const db = migratedDb(new URL('migrations/', import.meta.url), old);
  const clock = { now: NOON };
  const made: Made = { creatures: [] };
  const ignited: Lit[] = [];
  const { sink, lines } = recorder();
  let deed: ((reach: Reach) => void) | null = null;
  const alarm: { at: number | null } = { at: null };
  const services = pushServices();
  const beings = (reach: Reach): Beings => ({
    ...IDLE,
    ignite: (lit) => {
      ignited.push(lit);
    },
    tick: () => {
      const now = deed;
      deed = null;
      now?.(reach);
      return null;
    },
  });
  const stood = () =>
    new World({
      db,
      secret: SECRET,
      beings: inhabited ?? beings,
      lyingIn: ({ room }) => ({
        ...finds(room),
        room,
        at: [0.5, 0, 0.5],
        yaw: 0,
      }),
      penIn: ({ room }) => {
        const pen = pens(room);
        return pen && { ...pen, room, at: [0.4, 0, 0.5], yaw: 0, as: 'pen' };
      },
      isPreview: !isLive,
      ...made,
      log: logger(sink, {}),
      clock: () => clock.now,
      ...pick(services, 'push', 'pushKey'),
      wake: (at) => {
        alarm.at = at;
      },
    });
  let world = stood();
  const page = () => pageOn((...ends) => world.join(...ends));
  const sessionOf = async (id: string, secret = SECRET) =>
    sealed(secret, bearerOf(id), new Date(clock.now));
  return {
    clock,
    made,
    ignited,
    lines,
    services,
    page,
    sessionOf,
    /** A page that said hello as the player of public ID `id`. */
    signedIn: async (id: string) => {
      const mine = page();
      const session = await sessionOf(id);
      await mine.ask({ do: 'hello', since: 0, session });
      return mine;
    },
    /** Has the beings do `work` when next they are called on, which is now. */
    being: (work: (reach: Reach) => void) => {
      deed = work;
      world.tick();
    },
    /** All `GET /ledger` answers with. */
    entries: () => world.entries(),
    /** All `GET /drawing` answers with for the restroom of key `room`. */
    drawnIn: (room: string) => world.drawnIn(room),
    tend: (tending: Tending) => world.tend(tending),
    grant: (granting: Granting) => world.cubons.grant(granting),
    claimable: async (claim: string) => world.cubons.claimable(claim),
    /** Every row its SQL holds in `table`. */
    kept: (table: string) => db.all(sql.raw(`SELECT * FROM ${table}`)),
    /** Has the browser at `endpoint` say that it has shown what it was pushed. */
    shown: (endpoint: string) => {
      world.shown(endpoint);
    },
    /** Ends the sessions of whoever `ids` are, as deleting their keys does. */
    retire: (...ids: string[]) => {
      world.forget(
        ids.map((id) => bearerOf(id).mark),
        null,
      );
    },
    /** Has the world forget the player of public ID `id`, as deleting their data does. */
    forget: (id: string) => {
      world.forget([bearerOf(id).mark], id);
    },
    restart: () => {
      world = stood();
      world.tick();
    },
    /** Rings the object's alarm each time it is due, for `hours`. */
    elapse: (hours: number) => {
      const until = clock.now + hours * 3_600_000;
      while (alarm.at !== null && alarm.at <= until) {
        clock.now = Math.max(clock.now, alarm.at);
        world.tick();
      }
      clock.now = until;
    },
  };
}

/** A world where the player of public ID `id`, new here, has just set the mannequin of `DEEP` alight, and stands there yet. */
export async function burning(id: string, parts?: Standing) {
  const world = standing(parts);
  const { room, at, beat } = await mannequinOn(DEEP.n);
  world.clock.now = at;
  const page = await world.signedIn(id);
  await page.stand(room);
  await burns(page);
  return { world, page, room, beat };
}

/** The planted world's one room for sale on floor 2. */
export const LOT: Room = { n: 2, x: 1n, y: 1n };

/** A page of the player of public ID `id`, new here, who has just bought `LOT` and has `left` cubles. */
export async function ownerOf(
  { signedIn }: ReturnType<typeof standing>,
  id: string,
  left: number,
) {
  const page = await signedIn(id);
  await page.stand(LOT);
  await page.ask({
    do: 'free',
    count: priceOf('room', LOT.n) - FIRST_GIFT + left,
  });
  const room = roomKey(LOT);
  assert.equal(await page.ask({ do: 'buy', room }), null);
  assert.equal(page.balance(), left);
  return page;
}
