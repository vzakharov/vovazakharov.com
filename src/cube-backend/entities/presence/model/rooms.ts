import type {
  Location,
  Movement,
  Presence,
} from '@/cube/shared/backend-protocol';

type Send = (event: Presence) => void;

type Room = {
  occupants: Map<string, Location>;
  watching: Set<Send>;
};

/** Rooms exist only while occupied or within somebody's sight or hearing. */
export class Rooms {
  readonly #rooms = new Map<string, Room>();

  #room(key: string): Room {
    const room = this.#rooms.get(key) ?? {
      occupants: new Map<string, Location>(),
      watching: new Set<Send>(),
    };
    this.#rooms.set(key, room);
    return room;
  }

  #prune(key: string, room: Room): void {
    if (room.occupants.size === 0 && room.watching.size === 0)
      this.#rooms.delete(key);
  }

  /** A connection remembers only its own room and subscriptions. */
  join(id: string, send: Send) {
    let here: string | null = null;
    let watched = new Set<string>();
    let count = 0;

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

    return {
      move: ({ pose, watch: keys, step }: Movement) => {
        if (keys !== undefined) watch(new Set(keys));
        const room = this.#room(pose.room);
        if (here !== pose.room) leave(room);
        here = pose.room;
        room.occupants.set(id, pose);
        const event: Presence = { id, pose };
        if (step !== undefined) event.step = { strength: step, count: ++count };
        for (const notify of room.watching) {
          if (notify !== send) notify(event);
        }
      },
      close: () => {
        leave();
        watch(new Set());
      },
    };
  }
}
