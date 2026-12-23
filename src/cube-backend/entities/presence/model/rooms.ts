import { pick } from '@/kernel/shared/lib/collections';
import type { WithId } from '@/kernel/shared/typings';

import {
  type Body,
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  type Movement,
  type Presence,
} from '@/cube/shared/backend-protocol';

type Send = (event: Presence) => void;

/** The protocol has validated the decimal floor/x/y key. */
const floorOf = (key: string) => Number.parseInt(key, 10);

/** One socket's eye: `shares` once its floor is one where players meet. */
type Viewer = WithId & { send: Send; shares: boolean };

type Room = {
  occupants: Map<string, Body>;
  watching: Set<Viewer>;
  listening: Set<Viewer>;
};

/** A being is seen on every floor, a player only by those who share theirs. */
const sees = ({ id, shares }: Viewer, body: Body): boolean =>
  body.id !== id && (shares || body.being !== undefined);

/**
 * Who is in which room, and who watches or listens there. Players stand in
 * rooms from `FIRST_SHARED_FLOOR` down, beings in any. A room is kept while it
 * has occupants or subscribers.
 */
export class Rooms {
  readonly #rooms = new Map<string, Room>();
  /** The room each body stands in. */
  readonly #stands = new Map<string, string>();

  #room(key: string): Room {
    const room = this.#rooms.get(key) ?? {
      occupants: new Map<string, Body>(),
      watching: new Set<Viewer>(),
      listening: new Set<Viewer>(),
    };
    this.#rooms.set(key, room);
    return room;
  }

  #prune(key: string, room: Room): void {
    if (
      room.occupants.size === 0 &&
      room.watching.size === 0 &&
      room.listening.size === 0
    )
      this.#rooms.delete(key);
  }

  /** Takes the body `id` out of its room, bound for `next` if anywhere. */
  #leave(id: string, next?: Room): void {
    const key = this.#stands.get(id);
    if (key === undefined) return;
    const room = this.#room(key);
    const body = room.occupants.get(id);
    this.#stands.delete(id);
    room.occupants.delete(id);
    for (const viewer of room.watching) {
      // A watcher following both rooms gets one continuous move.
      if (
        body !== undefined &&
        sees(viewer, body) &&
        next?.watching.has(viewer) !== true
      )
        viewer.send({ id, pose: null });
    }
    this.#prune(key, room);
  }

  /**
   * Shows the body of `event` where it now is to all who see it there: a
   * player's own move, or a being's, whose null pose takes it out of the world.
   */
  show(event: Presence): void {
    const { step, ...body } = event;
    const { id, pose } = body;
    if (pose === null) {
      this.#leave(id);
      return;
    }
    const room = this.#room(pose.room);
    if (this.#stands.get(id) !== pose.room) this.#leave(id, room);
    this.#stands.set(id, pose.room);
    room.occupants.set(id, body);
    for (const viewer of room.watching) {
      if (sees(viewer, body)) viewer.send(event);
    }
    if (step !== undefined) this.#tread(room, event);
  }

  /** Sends `event`'s footstep to those who only hear `room`. */
  #tread(room: Room, event: Presence): void {
    for (const viewer of room.listening) {
      if (viewer.id !== event.id) viewer.send(event);
    }
  }

  /** Whether anyone's eye is on the room `key`. */
  watched(key: string): boolean {
    return (this.#rooms.get(key)?.watching.size ?? 0) > 0;
  }

  join(id: string, send: Send) {
    const viewer: Viewer = { id, send, shares: false };
    let watched = new Set<string>();
    let listening = new Set<string>();
    let count = 0;
    let lastFloor = 0;

    // No snapshots or departures for rooms heard only through a slab.
    const listen = (next: Set<string>) => {
      for (const key of listening) {
        if (next.has(key)) continue;
        const room = this.#room(key);
        room.listening.delete(viewer);
        this.#prune(key, room);
      }
      for (const key of next) {
        if (!listening.has(key)) this.#room(key).listening.add(viewer);
      }
      listening = next;
    };

    /** Watches `next` alone, `shares` or not, told what came into sight and left it. */
    const watch = (next: Set<string>, shares: boolean) => {
      const before = { ...viewer };
      viewer.shares = shares;
      for (const key of watched) {
        const room = this.#room(key);
        for (const body of room.occupants.values()) {
          if (sees(before, body) && !(next.has(key) && sees(viewer, body)))
            send({ ...pick(body, 'id'), pose: null });
        }
        if (next.has(key)) continue;
        room.watching.delete(viewer);
        this.#prune(key, room);
      }
      for (const key of next) {
        const room = this.#room(key);
        room.watching.add(viewer);
        for (const body of room.occupants.values()) {
          if (sees(viewer, body) && !(watched.has(key) && sees(before, body)))
            send(body);
        }
      }
      watched = next;
    };

    const leave = () => {
      this.#leave(id);
    };

    return {
      move: ({ pose, watch: keys, listen: heard, step }: Movement) => {
        const floor = floorOf(pose.room);
        const shares = floor >= FIRST_SHARED_FLOOR;
        if (keys !== undefined || floor !== lastFloor) {
          lastFloor = floor;
          watch(new Set(keys), shares);
          listen(
            new Set(
              heard?.filter((key) => {
                const other = floorOf(key);
                return (
                  floor >= FIRST_AUDIBLE_FLOOR &&
                  other >= FIRST_AUDIBLE_FLOOR &&
                  Math.abs(other - floor) === 1 &&
                  // A player in sight brings their steps along.
                  !(shares && other >= FIRST_SHARED_FLOOR && watched.has(key))
                );
              }),
            ),
          );
        }
        const event: Presence = { id, pose };
        if (step !== undefined && floor >= FIRST_AUDIBLE_FLOOR)
          event.step = { strength: step, count: ++count };
        if (shares) {
          this.show(event);
          return;
        }
        leave();
        const room = this.#rooms.get(pose.room);
        if (event.step !== undefined && room !== undefined)
          this.#tread(room, event);
      },
      /** Takes the body out of its room, its eye staying on what it watches. */
      leave,
      close: () => {
        leave();
        watch(new Set(), false);
        listen(new Set());
      },
    };
  }
}
