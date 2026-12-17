import {
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  type Location,
  type Movement,
  type Presence,
} from '@/cube/shared/backend-protocol';

type Send = (event: Presence) => void;

/** The protocol has validated the decimal floor/x/y key. */
const floorOf = (key: string) => Number.parseInt(key, 10);

type Room = {
  occupants: Map<string, Location>;
  watching: Set<Send>;
  listening: Set<Send>;
};

/** Rooms exist only while occupied or within somebody's sight or hearing. */
export class Rooms {
  readonly #rooms = new Map<string, Room>();

  #room(key: string): Room {
    const room = this.#rooms.get(key) ?? {
      occupants: new Map<string, Location>(),
      watching: new Set<Send>(),
      listening: new Set<Send>(),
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

  /** A connection remembers only its own room and subscriptions. */
  join(id: string, send: Send) {
    let here: string | null = null;
    let watched = new Set<string>();
    let listening = new Set<string>();
    let count = 0;
    let lastFloor = 0;

    // No snapshots or departures for rooms heard only through a slab.
    const listen = (next: Set<string>) => {
      for (const key of listening) {
        if (next.has(key)) continue;
        const room = this.#room(key);
        room.listening.delete(send);
        this.#prune(key, room);
      }
      for (const key of next) {
        if (!listening.has(key)) this.#room(key).listening.add(send);
      }
      listening = next;
    };

    const watch = (next: Set<string>) => {
      for (const key of watched) {
        if (next.has(key)) continue;
        const room = this.#room(key);
        room.watching.delete(send);
        for (const other of room.occupants.keys()) {
          if (other !== id) send({ id: other, pose: null });
        }
        this.#prune(key, room);
      }
      for (const key of next) {
        if (watched.has(key)) continue;
        const room = this.#room(key);
        room.watching.add(send);
        for (const [other, pose] of room.occupants) {
          if (other !== id) send({ id: other, pose });
        }
      }
      watched = next;
    };

    const leave = (next?: Room) => {
      if (here === null) return;
      const room = this.#room(here);
      room.occupants.delete(id);
      // A listener following both rooms gets one continuous move.
      for (const notify of room.watching) {
        if (notify !== send && next?.watching.has(notify) !== true)
          notify({ id, pose: null });
      }
      this.#prune(here, room);
      here = null;
    };

    const close = () => {
      leave();
      watch(new Set());
      listen(new Set());
    };

    return {
      move: ({ pose, watch: keys, listen: heard, step }: Movement) => {
        const floor = floorOf(pose.room);
        if (floor < FIRST_AUDIBLE_FLOOR) {
          close();
          return;
        }
        const shared = floor >= FIRST_SHARED_FLOOR;
        if (keys !== undefined || floor !== lastFloor) {
          lastFloor = floor;
          watch(
            new Set(
              shared
                ? (keys ?? []).filter(
                    (key) => floorOf(key) >= FIRST_SHARED_FLOOR,
                  )
                : [],
            ),
          );
          listen(
            new Set(
              heard?.filter((key) => {
                const other = floorOf(key);
                return (
                  !watched.has(key) &&
                  other >= FIRST_AUDIBLE_FLOOR &&
                  Math.abs(other - floor) === 1
                );
              }),
            ),
          );
        }
        if (!shared) {
          leave();
          if (step === undefined) return;
        }
        const room = this.#room(pose.room);
        if (shared) {
          if (here !== pose.room) leave(room);
          here = pose.room;
          room.occupants.set(id, pose);
        }
        const event: Presence = { id, pose };
        if (step !== undefined) event.step = { strength: step, count: ++count };
        for (const notify of room.watching) {
          if (notify !== send) notify(event);
        }
        if (step !== undefined) {
          for (const notify of room.listening) {
            if (notify !== send) notify(event);
          }
        }
        if (!shared) this.#prune(pose.room, room);
      },
      close,
    };
  }
}
