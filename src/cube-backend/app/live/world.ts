import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import {
  COMMAND,
  type Command,
  type Death,
  type Denial,
  type Drawing,
  type Entry,
  FILMING,
  type Location,
  MOVEMENT,
  type Movement,
  type News,
} from '@/cube/shared/backend-protocol';

import { opened, sealed } from '@/cube-backend/shared/session';
import type { WithDb } from '@/cube-backend/shared/sql';
import {
  ledgerIn,
  type Place,
  type ServerLedger,
} from '@/cube-backend/entities/ledger';
import { Rooms } from '@/cube-backend/entities/presence';
import type { Beings } from '@/cube-backend/features/beings';
import type { Reach } from '@/cube-backend/features/beings/index.no-browser';

import type { Serving } from '../api/answer';
import { arrived, isKept, owedBy, readiedWhere, settledBy } from './arriving';
<<<<<<< HEAD
import { keptIn } from './chronicle';
import { type Commits, commitsIn } from './commits';
import type { Floor, Rules } from './floor';
=======
import { chronicleIn } from './chronicle';
import { type Commits, commitsIn } from './commits';
import { type Figures, figuresIn } from './figures';
import type { Floor, Rules } from './floor';
import { forgets } from './forgetting';
>>>>>>> origin/claude/cube-player-traces-8EhGS
import { gifted } from './gift';
import type { Order } from './orders';
import { carrying, type Guest, type Player, type WithClock } from './players';
import { reachIn } from './reaching';

/** What a page says over its socket, pings aside. */
const SAID = z.union([COMMAND, MOVEMENT, FILMING]);

type WorldParts = Rules &
  Serving &
  WithDb &
  WithClock & {
    beings: (reach: Reach) => Beings;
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
  readonly #commit: Commits['commit'];
  readonly #after: Commits['after'];
  readonly #rooms = new Rooms();
  readonly #ledger: ServerLedger;
  readonly #beings: Beings;
  readonly #floor: Floor;
  readonly #guests = new Set<Guest>();
  readonly #players = new Map<string, Player>();
<<<<<<< HEAD
=======
  readonly #figures: Figures;
>>>>>>> origin/claude/cube-player-traces-8EhGS

  constructor(parts: WorldParts) {
    this.#parts = parts;
    const { commit, after } = commitsIn(parts);
    this.#commit = commit;
    this.#after = after;
    this.#ledger = ledgerIn(parts.db);
<<<<<<< HEAD
    const { chronicle, settle } = keptIn(
      { ledger: this.#ledger },
      after,
      (account, news) => {
        this.#tell(account, news);
      },
    );
    const reach: Reach = {
      ...pick(parts, 'db'),
      show: (presence) => {
        this.#after(() => {
          this.#rooms.show(presence);
        });
      },
      seen: (room) => this.#rooms.seen(room),
      watched: (room) => this.#rooms.watched(room),
      bodyOf: (account) => this.#players.get(account)?.mover?.id ?? null,
      isOwn: (account, room) =>
        chronicle.altered().sold.get(room)?.owner === account,
      burnsUntil: (account) => {
        const struck = this.#floor.struck.get(account)?.epochMs;
        return struck === undefined ? 0 : struck + 1000 * MATCH_BURNS_FOR;
      },
      kill: (account, death) => {
        this.#kill(account, death);
      },
      owes: (account, sins) => {
        this.#floor.tell(account, { news: 'sins', sins });
      },
      settle,
    };
    this.#beings = parts.beings(reach);
    this.#floor = {
      ...pick(parts, 'lyingIn', 'penIn', 'givesFreely'),
      ...chronicle,
=======
    this.#figures = figuresIn(this.#rooms, { ledger: this.#ledger });
    const reach = reachIn(
      {
        ...pick(parts, 'db'),
        after,
        bodies: this.#rooms,
        players: this.#players,
        figures: this.#figures,
        floor: () => this.#floor,
      },
      (account, death) => {
        this.#kill(account, death);
      },
    );
    this.#beings = parts.beings(reach);
    this.#floor = {
      ...pick(parts, 'lyingIn', 'givesFreely'),
      ...chronicleIn({
        after,
        ledger: this.#ledger,
        tell: (account, news) => {
          this.#tell(account, news);
        },
      }),
>>>>>>> origin/claude/cube-player-traces-8EhGS
      ...pick(this.#beings, 'ignite', 'isStoodBy'),
      ledger: this.#ledger,
      struck: new Map(),
      owed: new Map(),
      tell: (account, news) => {
<<<<<<< HEAD
        after(() => {
=======
        this.#after(() => {
>>>>>>> origin/claude/cube-player-traces-8EhGS
          this.#tell(account, news);
        });
      },
      carry: carrying({
        ...pick(parts, 'clock'),
        after,
        ledger: this.#ledger,
        beings: this.#beings,
        players: this.#players,
      }),
    };
    for (const account of this.#ledger.placed()) this.#figures.stand(account);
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
        if ('film' in said) {
          guest.body.film(said);
          this.tick();
        } else if (!('do' in said)) {
          this.#move(guest, said);
          if (said.ask !== undefined) this.#answer(guest, said.ask, null);
        } else if (said.do === 'hello') await this.#hello(guest, said);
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

<<<<<<< HEAD
  /** What is drawn on the drawing in the restroom of key `room`, which anybody may see; null where none hangs. */
  drawnIn(room: string): Drawing | null {
    return this.#ledger.drawnIn(room);
  }

  /** Ends every session opened with a cube key of one of `marks`. */
  retire(marks: readonly string[]): void {
=======
  /**
   * Ends every session opened with a cube key of one of `marks`, and leaves
   * nothing of the player `account` they are of, null for one nobody can name.
   */
  forget(marks: readonly string[], account: string | null): void {
    const now = this.#parts.clock();
>>>>>>> origin/claude/cube-player-traces-8EhGS
    this.#commit(() => {
      for (const mark of marks) this.#ledger.retire(mark, now);
    });
    // Before their sockets close, or closing them would leave a figure.
    if (account !== null) this.#players.delete(account);
    // Told so when it says hello again, its page signs out.
    for (const guest of this.#guests) {
      if (guest.mark !== null && marks.includes(guest.mark))
        this.#dismiss(guest);
    }
    if (account === null) return;
    this.#commit(() => {
      forgets(this.#floor, this.#beings, account, now);
    });
    this.#figures.drop(account);
    this.tick();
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

  /** Lets the beings get on with it and takes what has fallen due, and asks to be called for the next of either. */
  tick(): void {
    const now = this.#parts.clock();
    const next = this.#commit(() => {
      const due = settledBy(this.#floor, now) ?? Infinity;
      return Math.min(this.#beings.tick(now) ?? Infinity, due);
    });
    this.#parts.wake(next === Infinity ? null : next, () => {
      this.tick();
    });
  }

<<<<<<< HEAD
  /** `Tell`s it, a page yet to be greeted aside: that one hears of it all then. */
=======
  /** `Tell`s it, but not to a page yet to be greeted, which hears of it all then. */
>>>>>>> origin/claude/cube-player-traces-8EhGS
  #tell(account: string | null, news: News): void {
    const guests =
      account === null ? this.#guests : this.#players.get(account)?.guests;
    for (const { greeted, send } of guests ?? []) if (greeted) send(news);
  }

  #kill(account: string, death: Death): void {
    if (this.#ledger.deathOf(account) !== null) return;
    this.#ledger.die(account, death);
    this.#floor.owed.delete(account);
    this.#after(() => {
      this.#figures.drop(account);
      const player = this.#players.get(account);
      if (player === undefined) return;
      player.dead = true;
      for (const guest of player.guests) {
        guest.body.leave();
        guest.send({ news: 'death', death });
      }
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
        sins: this.#beings.sins(account),
        ...this.#commit(() => gifted(this.#floor, account, at)),
        ...this.#left(account),
      });
      const owed = owedBy(this.#floor, account, at);
      if (owed !== null) guest.send({ news: 'owed', owed });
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

  /** Has `guest` be nobody's, its player gone once it was their last, and a figure of them left there. */
  #part(guest: Guest): void {
    const { account } = guest;
    guest.account = null;
    const player = account === null ? undefined : this.#players.get(account);
    if (account === null || player === undefined) return;
    player.guests.delete(guest);
    if (player.mover === guest) player.mover = null;
    if (player.guests.size > 0) return;
    this.#players.delete(account);
    const { at, dead } = player;
    if (at !== null) {
      this.#commit(() => {
        this.#ledger.keepPlace(account, at);
        // Where the dead lie is no news to what still hunts: they rise elsewhere.
        if (!dead) this.#whereabouts(account, at);
        this.#beings.parted(account);
      });
    }
    this.#figures.stand(account);
    this.tick();
  }

  #whereabouts(account: string, { pose, ashore }: Place): void {
    this.#beings.whereabouts(account, pose, this.#parts.clock(), ashore);
  }

  #move(guest: Guest, movement: Movement): void {
    const { account, body, at: before } = guest;
    const player = account === null ? undefined : this.#players.get(account);
    if (player?.dead === true) return;
    if (account !== null) this.#figures.drop(account);
    body.move(movement);
    const { pose, ashore = false, watch, arrived: begunIn } = movement;
    const at = { pose, ashore };
    const crossed = before?.pose.room !== pose.room;
    guest.at = at;
    if (account !== null && player !== undefined) {
      const was = player.at ?? this.#ledger.placeOf(account);
      player.at = at;
      player.mover = guest;
      const now = this.#parts.clock();
      this.#commit(() => {
        if (begunIn !== undefined)
          arrived(this.#floor, account, was, begunIn, now);
        // An arrival is judged but once, so wherever it leads is known from now on.
        if (
          begunIn !== undefined ||
          isKept(was?.pose, pose, now - player.keptAt)
        ) {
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
    const ready = await readiedWhere(order, this.#floor);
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
    // A fire lit, a room bought, a match struck: each is news to a being.
    if (denied === null) this.tick();
  }
}
