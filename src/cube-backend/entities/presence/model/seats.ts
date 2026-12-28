import { pick } from '@/kernel/shared/lib/collections';

import {
  type AtMachine,
  type Coin,
  FIRST_SHARED_FLOOR,
  LONGEST_PLAY,
  MOST_AT_ONCE,
  type Movement,
  type Pressed,
  roomOfMachine,
  type Seated,
  type Seating,
} from '@/cube/shared/backend-protocol';

import { floorOf, type Rooms, type Send } from './rooms';

/** A play so far, whole: enough to have it over again. */
type Kept = Coin & Pressed;

/** The most presses kept of one play: an hour's, at nine a second. */
export const MOST_KEPT = 1 << 15;

/** A play, and the machine it is on. */
export type Playing = AtMachine & { play: Kept };

/** Somebody at a machine, and what they play there. */
type Seat = AtMachine & { sitter: string; play: Kept | null };

/** The room others see who is at `machine` in, one player to it; null where each has it to themselves. */
function sharedRoomOf(machine: string): string | null {
  const room = roomOfMachine(machine);
  return room !== null && floorOf(room) >= FIRST_SHARED_FLOOR ? room : null;
}

/** What tells of `play` on `machine` from its beginning, however long it is. */
function* retold(machine: string, play: Kept): Generator<Seated> {
  yield { seat: 'coin', machine, ...pick(play, 'seed', 'text') };
  const { presses, until } = play;
  for (let at = 0; at <= presses.length; at += MOST_AT_ONCE) {
    const isLast = at + MOST_AT_ONCE > presses.length;
    yield {
      seat: 'press',
      machine,
      presses: presses.slice(at, at + MOST_AT_ONCE),
      // Nobody may run on past the presses that are still to be told of.
      until: isLast ? until : 0,
    };
  }
}

/**
 * Who sits at which arcade machine, first come, and what they play there: told
 * to whoever watches its room, the play so far to whoever comes later. Nothing
 * here outlives the sockets. On a floor where players do not meet, and at the
 * arcade, each has every machine to themselves.
 */
export class Seats {
  readonly #rooms: Rooms;
  /** By machine, and, where players do not meet, by whose it is as well. */
  readonly #seats = new Map<string, Seat>();

  constructor(rooms: Rooms) {
    this.#rooms = rooms;
  }

  #tell({ machine, sitter }: Seat, event: Seated): void {
    const room = sharedRoomOf(machine);
    if (room !== null) this.#rooms.tell(room, sitter, event);
  }

  /** Has a socket's body join the rooms, its hands free. */
  join(id: string, send: Send) {
    const body = this.#rooms.join(id, send);
    /** The room it stands in; null before its first move, and on the island. */
    let room: string | null = null;
    let seat: Seat | null = null;
    let watched = body.watched();

    const keyOf = (machine: string): string =>
      sharedRoomOf(machine) === null ? `${machine} ${id}` : machine;

    const leave = (): void => {
      if (seat === null) return;
      const { machine } = seat;
      this.#seats.delete(keyOf(machine));
      this.#tell(seat, { seat: 'free', machine });
      seat = null;
    };
    /** Has it stand in `next`, and let go of a machine that is not there. */
    const enter = (next: string | null): void => {
      room = next;
      if (seat !== null && roomOfMachine(seat.machine) !== room) leave();
    };
    const take = (machine: string): void => {
      leave();
      const key = keyOf(machine);
      if (room !== roomOfMachine(machine) || this.#seats.has(key)) {
        send({ seat: 'refused', machine });
        return;
      }
      seat = { machine, sitter: id, play: null };
      this.#seats.set(key, seat);
      this.#tell(seat, { seat: 'taken', machine });
    };
    const press = (taken: Seat, { presses, until }: Pressed): void => {
      const { machine, play } = taken;
      if (play === null) return;
      if (
        until < play.until ||
        until >= LONGEST_PLAY ||
        play.presses.length + presses.length > MOST_KEPT
      ) {
        // Too long to keep: it goes on for its player alone.
        taken.play = null;
        this.#tell(taken, { seat: 'taken', machine });
        return;
      }
      play.presses.push(...presses);
      play.until = until;
      this.#tell(taken, { seat: 'press', machine, presses, until });
    };
    /** Tells of the machines that came into sight, and left it. */
    const look = (): void => {
      const before = watched;
      watched = body.watched();
      if (watched === before) return;
      for (const { machine, sitter, play } of this.#seats.values()) {
        const there = sharedRoomOf(machine);
        if (there === null || sitter === id) continue;
        if (watched.has(there) === before.has(there)) continue;
        if (before.has(there)) send({ seat: 'free', machine });
        else if (play === null) send({ seat: 'taken', machine });
        else for (const event of retold(machine, play)) send(event);
      }
    };

    const begin = (taken: Seat, coin: Coin): void => {
      const { machine } = taken;
      taken.play = { ...coin, presses: [], until: 0 };
      this.#tell(taken, { seat: 'coin', machine, ...coin });
    };

    return {
      ...pick(body, 'film', 'wear'),
      move: (movement: Movement): void => {
        body.move(movement);
        const { pose, ashore } = movement;
        enter(ashore === true ? null : pose.room);
        look();
      },
      /** Has its player do at a machine what their page says they do; what cannot be is passed over. */
      sit: (said: Seating): void => {
        if (said.seat === 'take') take(said.machine);
        else if (said.seat === 'leave') leave();
        else if (seat !== null) {
          if (said.seat === 'press') press(seat, said);
          else begin(seat, pick(said, 'seed', 'text'));
        }
      },
      /** What its player plays; null for nothing. */
      playing: (): Playing | null => {
        if (!seat?.play) return null;
        const { machine, play } = seat;
        return { machine, play };
      },
      /** Takes the body out of its room, its eye staying on what it watches. */
      leave: (): void => {
        enter(null);
        body.leave();
      },
      close: (): void => {
        leave();
        body.close();
      },
    };
  }
}
