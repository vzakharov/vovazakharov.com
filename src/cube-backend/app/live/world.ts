import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';
import type { WithId } from '@/kernel/shared/typings';

import {
  COMMAND,
  type Command,
  type Death,
  type Denial,
  type Entry,
  type Ledger,
  type Location,
  MOVEMENT,
  type Movement,
  type News,
  overlaid,
  type Presence,
  type Writing,
} from '@/cube/shared/backend-protocol';
import { type Altered, alteredBy, roomKey } from '@/cube/entities/world';

import { opened, sealed } from '@/cube-backend/shared/session';
import type { WithDb } from '@/cube-backend/shared/sql';
import {
  ledgerIn,
  type Place,
  type ServerLedger,
  type WithPlace,
} from '@/cube-backend/entities/ledger';
import { Rooms } from '@/cube-backend/entities/presence';
import type { Beings, Reach } from '@/cube-backend/features/beings';

import type { Serving } from '../api/answer';
import { type Floor, type Order, readied, type Rules } from './orders';

/** What a page says over its socket, pings aside. */
const SAID = z.union([COMMAND, MOVEMENT]);

/** How often a player on the move has their place written down, at most. */
const PLACE_KEPT_MS = 10_000;

/** One socket and whoever is on it: `account` null while nobody is signed in. */
type Guest = WithPlace &
  WithId & {
    send: (event: News | Presence) => void;
    /** Closes its socket, once the world is done with it. */
    leave: () => void;
    /** Its body, told of by its `id`. */
    body: ReturnType<Rooms['join']>;
    /** Whether it said hello, and so is told what changes. */
    greeted: boolean;
    account: string | null;
    /** The mark of the cube key its session was opened with. */
    mark: string | null;
    closed: boolean;
  };

/** A signed-in player with a socket open, or several. */
type Player = WithPlace & {
  guests: Set<Guest>;
  /** The one of them that moved last. */
  mover: Guest | null;
  /** When the last move of any of them was last written down. */
  keptAt: number;
  /** Whether a death waits for them, their body gone until they rise. */
  dead: boolean;
};

type WorldParts = Rules &
  Serving &
  WithDb & {
    beings: (reach: Reach) => Beings;
    clock: () => number;
    /** Has `call` run at an instant, or never, in place of what was asked before. */
    wake: (at: number | null, call: () => void) => void;
  };

/**
 * The one world every player shares, over the sockets and the SQL it is given.
 * Whatever changes it runs as one transaction, and is told to players once
 * that has held.
 */
export class World {
  readonly #parts: WorldParts;
  readonly #rooms = new Rooms();
  readonly #ledger: ServerLedger;
  readonly #beings: Beings;
  readonly #floor: Floor;
  readonly #guests = new Set<Guest>();
  readonly #players = new Map<string, Player>();
  /** Every entry but players'. */
  #lasting: Ledger;
  #altered: Altered;
  /** What waits for the transaction under way to hold; null outside of one. */
  #afterwards: Array<() => void> | null = null;

  constructor(parts: WorldParts) {
    this.#parts = parts;
    this.#ledger = ledgerIn(parts.db);
    this.#lasting = overlaid(new Map(), this.#ledger.toldTo(null, 0));
    this.#altered = alteredBy(this.#lasting);
    const reach: Reach = {
      ...pick(parts, 'db'),
      show: (presence) => {
        this.#after(() => {
          this.#rooms.show(presence);
        });
      },
      watched: (room) => this.#rooms.watched(room),
      bodyOf: (account) => this.#players.get(account)?.mover?.id ?? null,
      kill: (account, death) => {
        this.#kill(account, death);
      },
      settle: (room, beat) => {
        this.#write({ about: 'mannequin', room: roomKey(room), beat });
      },
    };
    this.#beings = parts.beings(reach);
    this.#floor = {
      ...pick(parts, 'hasMatchbox', 'givesFreely'),
      altered: () => this.#altered,
      ...pick(this.#beings, 'ignite'),
      ledger: this.#ledger,
      struck: new Map(),
      write: (writing) => {
        this.#write(writing);
      },
    };
  }

  /** Has a socket join the world; `hear` takes one message at a time, in order. */
  join(send: Guest['send'], leave: Guest['leave']) {
    const id = crypto.randomUUID();
    const guest: Guest = {
      id,
      send,
      leave,
      body: this.#rooms.join(id, send),
      greeted: false,
      account: null,
      mark: null,
      at: null,
      closed: false,
    };
    this.#guests.add(guest);
    return {
      hear: async (text: string): Promise<void> => {
        if (guest.closed) return;
        const said = SAID.parse(JSON.parse(text));
        if (!('do' in said)) this.#move(guest, said);
        else if (said.do === 'hello') await this.#hello(guest, said);
        else await this.#order(guest, said);
      },
      close: () => {
        this.#close(guest);
      },
    };
  }

  /** The whole ledger, which anybody may read. */
  entries(): Entry[] {
    return this.#ledger.all();
  }

  /** Ends every session opened with a cube key of one of `marks`. */
  retire(marks: readonly string[]): void {
    this.#commit(() => {
      for (const mark of marks) this.#ledger.retire(mark, this.#parts.clock());
    });
    // Told so when it says hello again, its page signs out.
    for (const guest of this.#guests) {
      if (guest.mark !== null && marks.includes(guest.mark))
        this.#dismiss(guest);
    }
  }

  /** Closes every socket. */
  disperse(): void {
    for (const guest of this.#guests) this.#dismiss(guest);
  }

  #dismiss(guest: Guest): void {
    this.#close(guest);
    guest.leave();
  }

  #close(guest: Guest): void {
    guest.closed = true;
    this.#guests.delete(guest);
    guest.body.close();
    this.#part(guest);
  }

  /** Lets the beings get on with it, and asks to be called when they next need it. */
  tick(): void {
    const next = this.#commit(() => this.#beings.tick(this.#parts.clock()));
    this.#parts.wake(next, () => {
      this.tick();
    });
  }

  /** Runs `work` whole or not at all, then tells of it. */
  #commit<Answer>(work: () => Answer): Answer {
    const afterwards: Array<() => void> = [];
    this.#afterwards = afterwards;
    let answer: Answer;
    try {
      answer = this.#parts.db.transaction(work);
    } finally {
      this.#afterwards = null;
    }
    for (const effect of afterwards) effect();
    return answer;
  }

  #after(effect: () => void): void {
    if (this.#afterwards === null)
      throw new Error('The world changes only inside a transaction');
    this.#afterwards.push(effect);
  }

  #write(writing: Writing): void {
    const entry = this.#ledger.write(writing);
    this.#after(() => {
      if (entry.about === 'player') {
        this.#tell(this.#players.get(entry.player)?.guests ?? [], entry);
        return;
      }
      this.#lasting = overlaid(this.#lasting, [entry]);
      this.#altered = alteredBy(this.#lasting);
      this.#tell(this.#guests, entry);
    });
  }

  #tell(guests: Iterable<Guest>, entry: Entry): void {
    for (const { greeted, send } of guests) {
      if (greeted) send({ news: 'entries', entries: [entry] });
    }
  }

  #kill(account: string, death: Death): void {
    if (this.#ledger.deathOf(account) !== null) return;
    this.#ledger.die(account, death);
    this.#after(() => {
      const player = this.#players.get(account);
      if (player === undefined) return;
      player.dead = true;
      for (const guest of player.guests) {
        guest.body.leave();
        guest.send({ news: 'death', death });
      }
    });
  }

  /** Gives `account` its cubles for showing up, and answers with what it says of them. */
  #gift(account: string, at: number): { gift?: number; giftsFrom?: number } {
    return this.#commit(() => {
      const { cubles, from } = this.#ledger.giftFor(account, at);
      if (cubles > 0) {
        const pocket = this.#ledger.pocketOf(account);
        this.#write({ ...pocket, balance: pocket.balance + cubles });
      }
      return {
        ...(cubles > 0 && { gift: cubles }),
        ...(from !== null && { giftsFrom: from }),
      };
    });
  }

  /** Where `account` left, where a being hunts it and no other page of its has it walking. */
  #left(account: string): { left?: Location } {
    if (this.#players.get(account)?.at || !this.#beings.isHunted(account)) {
      return {};
    }
    const place = this.#ledger.placeOf(account);
    return place === null || place.ashore ? {} : { left: place.pose };
  }

  async #hello(
    guest: Guest,
    { ask, session, since }: Extract<Command, { do: 'hello' }>,
  ): Promise<void> {
    const { secret, clock } = this.#parts;
    const at = clock();
    const bearer =
      session === undefined
        ? null
        : await opened(secret, session, new Date(at));
    const renewed =
      bearer === null ? null : await sealed(secret, bearer, new Date(at));
    if (guest.closed) return;
    this.#part(guest);
    // Asked only now, with nothing left to wait for that a key could go in.
    const isGood = bearer !== null && !this.#ledger.isRetired(bearer.mark);
    const account = isGood ? bearer.publicId : null;
    guest.mark = isGood ? bearer.mark : null;
    const death = account === null ? null : this.#enter(guest, account);
    // A death that waited comes first, so nothing is seen before it.
    if (death !== null) guest.send({ news: 'death', death });
    guest.greeted = false;
    if (account !== null && renewed !== null) {
      guest.send({
        news: 'welcome',
        player: account,
        body: guest.id,
        session: renewed,
        ...this.#gift(account, at),
        ...this.#left(account),
      });
    }
    const entries = this.#ledger.toldTo(account, since);
    if (entries.length > 0) guest.send({ news: 'entries', entries });
    guest.greeted = true;
    this.#answer(
      guest,
      ask,
      session !== undefined && account === null ? 'signed-out' : null,
    );
  }

  #answer({ send }: Guest, ask: number, denied: Denial | null): void {
    send({ news: 'answer', ask, ...(denied !== null && { denied }) });
  }

  /** Has `guest` be `account`'s, and answers with the death that waits for it. */
  #enter(guest: Guest, account: string): Death | null {
    const death = this.#ledger.deathOf(account);
    const player = this.#players.get(account) ?? {
      guests: new Set<Guest>(),
      mover: null,
      at: null,
      keptAt: 0,
      dead: death !== null,
    };
    this.#players.set(account, player);
    player.guests.add(guest);
    guest.account = account;
    if (player.dead) guest.body.leave();
    return death;
  }

  /** Has `guest` be nobody's, its player gone once it was their last. */
  #part(guest: Guest): void {
    const { account } = guest;
    guest.account = null;
    const player = account === null ? undefined : this.#players.get(account);
    if (account === null || player === undefined) return;
    player.guests.delete(guest);
    if (player.mover === guest) player.mover = null;
    if (player.guests.size > 0) return;
    this.#players.delete(account);
    const { at } = player;
    if (at === null) return;
    this.#commit(() => {
      this.#ledger.keepPlace(account, at);
      this.#whereabouts(account, at);
      this.#beings.parted(account);
    });
    this.tick();
  }

  #whereabouts(account: string, { pose, ashore }: Place): void {
    this.#beings.whereabouts(account, pose, this.#parts.clock(), ashore);
  }

  #move(guest: Guest, movement: Movement): void {
    const { account, body, at: before } = guest;
    const player = account === null ? undefined : this.#players.get(account);
    if (player?.dead === true) return;
    body.move(movement);
    const { pose, ashore = false, watch } = movement;
    const at = { pose, ashore };
    const crossed = before?.pose.room !== pose.room;
    guest.at = at;
    if (account !== null && player !== undefined) {
      player.at = at;
      player.mover = guest;
      const now = this.#parts.clock();
      this.#commit(() => {
        if (crossed && now - player.keptAt >= PLACE_KEPT_MS) {
          player.keptAt = now;
          this.#ledger.keepPlace(account, at);
        }
        this.#whereabouts(account, at);
      });
    }
    if (crossed || watch !== undefined) this.tick();
  }

  async #order(guest: Guest, order: Order): Promise<void> {
    const { account: orderer } = guest;
    if (orderer === null) {
      this.#answer(guest, order.ask, 'signed-out');
      return;
    }
    const ready = await readied(order, this.#floor);
    const { account, at, closed } = guest;
    if (closed || account === null) return;
    const denied = this.#commit(() =>
      order.do !== 'risen' && this.#ledger.deathOf(account) !== null
        ? 'dead'
        : ready({ account, at, epochMs: this.#parts.clock() }),
    );
    this.#parts.log.info('ordered', { ...pick(order, 'do'), denied });
    const player = this.#players.get(account);
    if (order.do === 'risen' && player !== undefined) player.dead = false;
    this.#answer(guest, order.ask, denied);
    if (order.do === 'light' && denied === null) this.tick();
  }
}
