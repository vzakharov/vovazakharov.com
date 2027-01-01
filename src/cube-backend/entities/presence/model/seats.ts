import { pick } from '@/kernel/shared/lib/collections';

import {
  type AtMachine,
  type Coin,
  FIRST_SHARED_FLOOR,
<<<<<<< HEAD
  floorOf,
  isKeepable,
=======
>>>>>>> origin/main
  MOST_AT_ONCE,
  type Movement,
  type Pressed,
  roomOfMachine,
  type Seated,
  type Seating,
} from '@/cube/shared/backend-protocol';

import type { Rooms, Send } from './rooms';

/** The most presses a play is kept with, to tell it over again: an hour's, at nine a second. */
export const MOST_KEPT = 1 << 15;

/** What runs a play along with its player. */
export type Following = {
  /** Takes in what was pressed since the last of it. */
  press: (pressed: Pressed) => void;
  /** Stops following it. */
  drop: () => void;
};

/** A play by its coin, and what runs it. */
type Begun<F> = { coin: Coin; followed: F };

/** A play, and the machine it is on. */
export type Playing<F> = AtMachine & Begun<F>;

type Play<F> = Begun<F> & {
  until: Pressed['until'];
  /** All that was pressed in it; null where that is more than is kept. */
  presses: number[] | null;
};

/** Somebody at a machine, and what they play there. */
type Seat<F> = AtMachine & { sitter: string; play: Play<F> | null };

/** The room others see who is at `machine` in, one player to it; null where each has it to themselves. */
function sharedRoomOf(machine: string): string | null {
  const room = roomOfMachine(machine);
  return room !== null && floorOf(room) >= FIRST_SHARED_FLOOR ? room : null;
}

/** What tells whoever comes later of the seat at `machine`: the play there from its beginning, or that there is somebody. */
function* retold<F>({ machine, play }: Seat<F>): Generator<Seated> {
  if (!play?.presses) {
    yield { seat: 'taken', machine };
    return;
  }
  const { coin, presses, until } = play;
  yield { seat: 'coin', machine, ...coin };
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
 * to whoever watches its room, the play so far to whoever comes later. Each
 * play is `follow`ed from its coin until its player is done with it. Nothing
 * here outlives the sockets. On a floor where players do not meet, and at the
 * arcade, each has every machine to themselves.
 */
export class Seats<F extends Following> {
  readonly #rooms: Rooms;
  readonly #follow: (coin: Coin) => F;
  /** By machine, and, where players do not meet, by whose it is as well. */
  readonly #seats = new Map<string, Seat<F>>();

  constructor(rooms: Rooms, follow: (coin: Coin) => F) {
    this.#rooms = rooms;
    this.#follow = follow;
  }

  #tell({ machine, sitter }: Seat<F>, event: Seated): void {
    const room = sharedRoomOf(machine);
    if (room !== null) this.#rooms.tell(room, sitter, event);
  }

  /** Has a socket's body join the rooms, its hands free. */
  join(id: string, send: Send) {
    const body = this.#rooms.join(id, send);
    /** The room it stands in; null before its first move, and on the island. */
    let room: string | null = null;
    let seat: Seat<F> | null = null;
    let watched = body.watched();

    const keyOf = (machine: string): string =>
      sharedRoomOf(machine) === null ? `${machine} ${id}` : machine;

    /** Has nothing more come of what is played at a seat. */
    const end = (taken: Seat<F>): void => {
      taken.play?.followed.drop();
      taken.play = null;
    };
    const leave = (): void => {
      if (seat === null) return;
      end(seat);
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
    const press = (taken: Seat<F>, { presses, until }: Pressed): void => {
      const { machine, play } = taken;
      if (play === null) return;
      if (until < play.until) {
        // The play goes on for its player alone.
        end(taken);
        this.#tell(taken, { seat: 'taken', machine });
        return;
      }
      const { presses: before, followed } = play;
      if (before !== null && before.length + presses.length <= MOST_KEPT)
        before.push(...presses);
      else play.presses = null;
      play.until = until;
      followed.press({ presses, until });
      this.#tell(taken, { seat: 'press', machine, presses, until });
    };
    /** Tells of the machines that came into sight, and left it. */
    const look = (): void => {
      const before = watched;
      watched = body.watched();
      if (watched === before) return;
      for (const there of this.#seats.values()) {
        const { machine, sitter } = there;
        const its = sharedRoomOf(machine);
        if (its === null || sitter === id) continue;
        if (watched.has(its) === before.has(its)) continue;
        if (before.has(its)) send({ seat: 'free', machine });
        else for (const event of retold(there)) send(event);
      }
    };

    const begin = (taken: Seat<F>, coin: Coin): void => {
      const { machine } = taken;
      end(taken);
      const followed = this.#follow(coin);
      taken.play = { coin, followed, presses: [], until: 0 };
      this.#tell(taken, { seat: 'coin', machine, ...coin });
    };

    return {
      ...pick(body, 'film', 'hear', 'talk', 'wear'),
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
      playing: (): Playing<F> | null => {
        if (!seat?.play) return null;
        return {
          ...pick(seat, 'machine'),
          ...pick(seat.play, 'coin', 'followed'),
        };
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
