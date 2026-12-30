import { pick } from '@/kernel/shared/lib/collections';

import {
  type Command,
  type Death,
  type Drawing,
  type Entry,
  type Movement,
  shownId,
} from '@/cube/shared/backend-protocol';

import { sealsUnder } from '@/cube-backend/shared/cubons';
import { opened, sealed } from '@/cube-backend/shared/session';
import { type Commits, commitsIn } from '@/cube-backend/shared/sql';
import type { Tending } from '@/cube-backend/shared/tending';
import {
  gifted,
  ledgerIn,
  type Place,
  type ServerLedger,
} from '@/cube-backend/entities/ledger';
import { Rooms, Seats } from '@/cube-backend/entities/presence';
import type { Beings } from '@/cube-backend/features/beings';
import {
  arrived,
  type Floor,
  isKept,
  type Order,
  owedBy,
  readied,
  recordingOn,
  settledBy,
} from '@/cube-backend/features/orders';

import { comesAlive, drawnThere } from './alive';
<<<<<<< HEAD:src/cube-backend/app/live/world.ts
import { arrived, isKept, readiedWhere } from './arriving';
import { chronicleIn } from './chronicle';
import { type Commits, commitsIn } from './commits';
import { cubonsOn } from './cubons';
import { owedBy, settledBy } from './dues';
import { type Figures, figuresIn } from './figures';
import type { Answered, Floor } from './floor';
=======
import { chronicleIn, type Tell } from './chronicle';
import { type Figures, figuresIn } from './figures';
>>>>>>> c6e68c15e18db4554aee53ef1a4bc6c8d938a998:src/cube-backend/widgets/world/model/world.ts
import { forgets } from './forgetting';
import { SAID, type WorldParts } from './parts';
import {
  type Guest,
  leftBy,
  newcomer,
  placingIn,
  type Player,
  stranger,
} from './players';
import { reachIn } from './reaching';
import { stirringOver } from './stirring';
import { tends } from './tending';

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
  readonly #seats = new Seats(this.#rooms);
  readonly #ledger: ServerLedger;
  readonly #beings: Beings;
  readonly #floor: Floor;
  readonly #record: ReturnType<typeof recordingOn>;
  readonly #guests = new Set<Guest>();
  readonly #players = new Map<string, Player>();
  readonly #figures: Figures;
  readonly cubons: ReturnType<typeof cubonsOn>;

  constructor(parts: WorldParts) {
    this.#parts = parts;
    const { commit, after } = commitsIn(parts);
    const ledger = ledgerIn(parts.db);
    this.#commit = commit;
    this.#after = after;
    this.#ledger = ledger;
    this.#figures = figuresIn(this.#rooms, { ledger });
    const chronicle = chronicleIn({ after, ledger, tell: this.#tell });
    const reach = reachIn(
      {
        ...pick(parts, 'db'),
        ...pick(chronicle, 'settle'),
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
      ...pick(parts, 'lyingIn', 'penIn', 'isPreview'),
      ...pick(chronicle, 'altered', 'write'),
      ...stirringOver(this.#beings),
      ledger,
      struck: new Map(),
      owed: new Map(),
      seals: sealsUnder(parts.secret),
      tell: (account, news) => {
        after(() => {
          this.#tell(account, news);
        });
      },
      ...placingIn({
        ...pick(parts, 'clock'),
        after,
        ledger,
        beings: this.#beings,
        players: this.#players,
      }),
    };
    this.#record = recordingOn(this.#floor, parts);
    this.cubons = cubonsOn(this.#floor, commit);
    commit(() => {
      comesAlive(this.#floor, parts.creatures);
    });
    for (const account of this.#ledger.placed()) this.#figures.stand(account);
  }

  /** Has a socket join the world; `hear` takes one message at a time, in order. */
  join(send: Guest['send'], leave: Guest['leave']) {
    const id = crypto.randomUUID();
    const body = this.#seats.join(id, send);
    const guest = stranger({ id, send, leave, body });
    this.#guests.add(guest);
    return {
      hear: async (text: string): Promise<void> => {
        if (guest.closed) return;
        const said = SAID.parse(JSON.parse(text));
        if ('film' in said) {
          guest.body.film(said);
          this.tick();
        } else if ('seat' in said) guest.body.sit(said);
        else if (!('do' in said)) {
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

  /** What is drawn in the restroom of key `room` for anybody to see; null where nothing is. */
  drawnIn(room: string): Drawing | null {
    return drawnThere(this.#ledger, this.#parts.creatures, room);
  }

  /** `tends` one of the drawings, and answers whether it did. */
  tend(tending: Tending): boolean {
    const now = this.#parts.clock();
    return this.#commit(() => tends(this.#floor, tending, now));
  }

  /**
   * Ends every session opened with a cube key of one of `marks`, and leaves
   * nothing of the player `account` they are of, null for one nobody can name.
   */
  forget(marks: readonly string[], account: string | null): void {
    const now = this.#parts.clock();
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

  /** `Tell`s it, but not to a page yet to be greeted, which hears of it all then. */
  readonly #tell: Tell = (account, news) => {
    const guests =
      account === null ? this.#guests : this.#players.get(account)?.guests;
    for (const { greeted, send } of guests ?? []) if (greeted) send(news);
  };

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

  async #hello(
    guest: Guest,
    { ask, session, since }: Extract<Command, { do: 'hello' }>,
  ): Promise<void> {
    const { secret, clock } = this.#parts;
    const at = clock();
    const now = new Date(at);
    const bearer =
      session === undefined ? null : await opened(secret, session, now);
    const renewed = bearer && (await sealed(secret, bearer, now));
    if (guest.closed) return;
    this.#part(guest);
    // Asked only now, with nothing left to wait for that a key could go in.
    const isGood = bearer !== null && !this.#ledger.isRetired(bearer.mark);
    const account = isGood ? bearer.publicId : null;
    guest.mark = isGood ? bearer.mark : null;
    const death = account === null ? null : this.#enter(guest, account);
    guest.was =
      account === null || guest.at === null
        ? null
        : this.#floor.placeNow(account);
    // Whoever already stands somewhere is seen there, and not where they left too.
    if (account !== null && guest.at !== null) this.#figures.drop(account);
    guest.body.wear(account === null ? null : shownId(account));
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
        taken: this.#ledger.takenFrom(account),
        ...this.#commit(() => gifted(this.#floor, account, at)),
        ...leftBy(account, {
          ledger: this.#ledger,
          beings: this.#beings,
          players: this.#players,
        }),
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

  #answer({ send }: Guest, ask: number, answer: Answered): void {
    const said = typeof answer === 'string' ? { denied: answer } : answer;
    send({ news: 'answer', ask, ...said });
  }

  /** Has `guest` be `account`'s, and answers with the death that waits for it. */
  #enter(guest: Guest, account: string): Death | null {
    const death = this.#ledger.deathOf(account);
    const player = this.#players.get(account) ?? newcomer(death !== null);
    this.#players.set(account, player);
    player.guests.add(guest);
    guest.account = account;
    if (player.dead) guest.body.leave();
    return death;
  }

  /** Has `guest` be nobody's, and a figure of its player stand where they left once no other page of theirs walks there. */
  #part(guest: Guest): void {
    const { account } = guest;
    guest.account = null;
    const player = account === null ? undefined : this.#players.get(account);
    if (account === null || player === undefined) return;
    player.guests.delete(guest);
    if (player.mover === guest) player.mover = null;
    if (player.guests.size === 0) this.#players.delete(account);
    if ([...player.guests].some((other) => other.at !== null)) return;
    const { at, dead } = player;
    if (at !== null) {
      player.at = null;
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
    if (crossed) guest.was = null;
    if (account !== null && player !== undefined) {
      const was = this.#floor.placeNow(account);
      player.at = at;
      player.mover = guest;
      const now = this.#parts.clock();
      const begun =
        begunIn === undefined ? null : { key: begunIn, stood: pose };
      this.#commit(() => {
        if (begun !== null) arrived(this.#floor, account, was, begun, now);
        // An arrival is judged but once, so wherever it leads is known from now on.
        if (begun !== null || isKept(was?.pose, pose, now - player.keptAt)) {
          player.keptAt = now;
          this.#ledger.keepPlace(account, at);
        }
        this.#whereabouts(account, at);
      });
    }
    if (crossed || watch !== undefined) this.tick();
  }

  async #order(guest: Guest, order: Order): Promise<void> {
    const { account: orderer, body } = guest;
    if (orderer === null) {
      this.#answer(guest, order.ask, 'signed-out');
      return;
    }
    const ready = await (order.do === 'record'
      ? this.#record({ asker: orderer, atPlay: body.playing() })
<<<<<<< HEAD:src/cube-backend/app/live/world.ts
      : readiedWhere(order, this.#floor, orderer));
    const { account, closed } = guest;
=======
      : readied(order, this.#floor));
    const { account, at, closed } = guest;
>>>>>>> c6e68c15e18db4554aee53ef1a4bc6c8d938a998:src/cube-backend/widgets/world/model/world.ts
    if (closed || account === null) return;
    const epochMs = this.#parts.clock();
    const answer = this.#commit(() =>
      order.do !== 'risen' && this.#ledger.deathOf(account) !== null
        ? 'dead'
        : ready({ ...pick(guest, 'at', 'was'), account, epochMs }),
    );
    const denied = typeof answer === 'string' ? answer : null;
    this.#parts.log.info('ordered', { ...pick(order, 'do'), denied });
    const player = this.#players.get(account);
    if (order.do === 'risen' && player !== undefined) player.dead = false;
    this.#answer(guest, order.ask, answer);
    // A fire lit, a room bought, a match struck: each is news to a being.
    if (denied === null) this.tick();
  }
}
