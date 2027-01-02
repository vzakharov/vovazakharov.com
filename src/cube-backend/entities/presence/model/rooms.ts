import { pick } from '@/kernel/shared/lib/collections';
import type { WithId } from '@/kernel/shared/typings';

import {
  type Body,
  type Filming,
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  floorOfRoom,
  type Hearing,
  type Location,
  type Movement,
  type Presence,
  SCREAM_CARRIES,
  type Seated,
  type Shown,
  type Talked,
  type Talking,
  unsounded,
  type Worn,
} from '@/cube/shared/backend-protocol';

import { audiences } from './audiences';
import { talkOf } from './talking';

export type Send = (event: Shown) => void;

/** How many rooms lie clear between two on one floor, along either axis. */
const roomsClear = (a = '', b = ''): number =>
  Math.max(0, Math.abs(Number(BigInt(a) - BigInt(b))) - 1);

/** Whether a scream in the room `from` may carry to somewhere in the room `to`. */
function carries(from: string, to: string): boolean {
  const [n, x, y] = from.split('/');
  const [floor, column, row] = to.split('/');
  return (
    n === floor &&
    Math.hypot(roomsClear(x, column), roomsClear(y, row)) < SCREAM_CARRIES
  );
}

/** One socket's eye and ear. */
type Viewer = WithId & {
  send: Send;
  /** Whether its floor is one where players meet. */
  shares: boolean;
  /** The rooms it watches. */
  watched: ReadonlySet<string>;
  /** The rooms its pictures show. */
  filmed: ReadonlySet<string>;
  /** The players whose voices it has on, by the ids of their bodies. */
  hears: ReadonlySet<string>;
  /** The room it hears from; null before its first move, and on the island. */
  ear: string | null;
};

type Room = {
  occupants: Map<string, Body>;
  watching: Set<Viewer>;
  listening: Set<Viewer>;
};

/** Players see each other only from the floors they share. */
const sees = ({ id, shares }: Viewer, body: Body): boolean =>
  body.id !== id && shares;

/** Whether `viewer` is told of a being in `room`: in sight, in a picture, or in earshot. */
const follows = ({ watched, filmed, ear }: Viewer, room: string): boolean =>
  watched.has(room) || filmed.has(room) || (ear !== null && carries(room, ear));

/** What somebody sees of the players' doings on a floor where they do not meet. */
const NOTHING: ReadonlySet<string> = new Set();

/** A being out in the world, and who knows of it. */
type Out = { event: Presence; room: string; told: Set<Viewer> };

/**
 * Who is in which room, and who watches or listens there. Players stand in
 * rooms from `FIRST_SHARED_FLOOR` down, and a room is kept while it has
 * occupants or subscribers. Beings are out on any floor, told of by earshot
 * as well as by room.
 */
export class Rooms {
  readonly #rooms = new Map<string, Room>();
  /** The room each body stands in. */
  readonly #stands = new Map<string, string>();
  readonly #viewers = new Set<Viewer>();
  readonly #beings = new Map<string, Out>();
  /** Whether anybody who sees the player `id` has their voice on. */
  readonly #isHeard = (id: string): boolean => {
    const room = this.#rooms.get(this.#stands.get(id) ?? '');
    for (const { shares, hears } of room?.watching ?? [])
      if (shares && hears.has(id)) return true;
    return false;
  };
  readonly #audiences = audiences(this.#isHeard);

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
   * Shows a being where it now is to all who are to know of it; a null pose
   * takes it out of the world.
   */
  show(event: Presence): void {
    const { step, ...body } = event;
    const { id, pose } = body;
    const before = this.#beings.get(id);
    if (pose === null) {
      for (const { send } of before?.told ?? []) send({ id, pose });
      this.#beings.delete(id);
      return;
    }
    const { room } = pose;
    const told = before?.told ?? new Set<Viewer>();
    this.#beings.set(id, { event: body, room, told });
    for (const viewer of this.#viewers) {
      if (follows(viewer, room)) {
        told.add(viewer);
        viewer.send(event);
      } else if (told.delete(viewer)) viewer.send({ id, pose: null });
    }
    if (step === undefined) return;
    for (const viewer of this.#rooms.get(room)?.listening ?? []) {
      if (!told.has(viewer)) viewer.send(event);
    }
  }

  /** Tells `viewer` of the beings that came within its reach, and left it. */
  #catchUp(viewer: Viewer): void {
    for (const [id, { event, room, told }] of this.#beings) {
      if (follows(viewer, room)) {
        if (told.has(viewer)) continue;
        told.add(viewer);
        viewer.send(event);
      } else if (told.delete(viewer)) viewer.send({ id, pose: null });
    }
  }

  /**
   * Shows a player's body where it now is to all who see it there. Those who
   * only hear it get its step without what it wears.
   */
  #appear(event: Presence, pose: Location): void {
    const { step, ...body } = event;
    const { id } = body;
    const room = this.#room(pose.room);
    const isNew = this.#stands.get(id) !== pose.room;
    if (isNew) this.#leave(id, room);
    this.#stands.set(id, pose.room);
    room.occupants.set(id, body);
    for (const viewer of room.watching) {
      if (sees(viewer, body)) viewer.send(event);
    }
    if (isNew) this.#audiences.settle([id]);
    if (step !== undefined) this.#tread(room, { id, pose, step });
  }

  /** Has a body with nobody in it stand at `pose`, a room where players meet, as theirs do, wearing `badge`. */
  stand(id: string, pose: Location, badge: string): void {
    this.#appear({ id, pose, badge }, pose);
  }

  /** Takes away the body `id` that `stand` put there. */
  unstand(id: string): void {
    this.#leave(id);
  }

  /** Sends `event`'s footstep to those who only hear `room`. */
  #tread(room: Room, event: Presence): void {
    for (const viewer of room.listening) {
      if (viewer.id !== event.id) viewer.send(event);
    }
  }

  /** Tells all who watch the room `key`, on a floor where players meet, of what the player `id` does there. */
  tell(key: string, id: string, event: Seated | Talked): void {
    const unheard = 'talk' in event ? unsounded(event) : event;
    for (const viewer of this.#rooms.get(key)?.watching ?? []) {
      if (!viewer.shares || viewer.id === id) continue;
      const told = viewer.hears.has(id) ? event : unheard;
      if (told !== null) viewer.send(told);
    }
  }

  /** Whether anyone has the room `key` in sight. */
  seen(key: string): boolean {
    return (this.#rooms.get(key)?.watching.size ?? 0) > 0;
  }

  /** Whether anyone is to know of a being in the room `key`: in sight, in a picture or in earshot. */
  watched(key: string): boolean {
    for (const viewer of this.#viewers) if (follows(viewer, key)) return true;
    return false;
  }

  join(id: string, send: Send) {
    const viewer: Viewer = {
      id,
      send,
      shares: false,
      watched: new Set(),
      filmed: new Set(),
      hears: new Set(),
      ear: null,
    };
    this.#viewers.add(viewer);
    this.#audiences.join(id, send);
    let listening = new Set<string>();
    let count = 0;
    let lastFloor = 0;
    let worn: Worn = {};
    /** Has the body wear `next` from now on, and tells those who see it. */
    const puts = (next: Worn) => {
      worn = next;
      const room = this.#rooms.get(this.#stands.get(id) ?? '');
      const pose = room?.occupants.get(id)?.pose ?? null;
      if (pose !== null) this.#appear({ id, pose, ...worn }, pose);
    };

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
      viewer.watched = next;
      for (const key of before.watched) {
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
          if (
            sees(viewer, body) &&
            !(before.watched.has(key) && sees(before, body))
          )
            send(body);
        }
      }
      this.#audiences.settle(viewer.hears);
    };

    const talk = talkOf(id, (event) => {
      this.tell(this.#stands.get(id) ?? '', id, event);
    });
    /** The body goes out of everybody's sight, and what it said with it. */
    const leave = () => {
      this.#leave(id);
      this.#audiences.settle([id]);
      talk.drop();
    };

    return {
      move: ({ pose, watch: keys, listen: heard, step, ashore }: Movement) => {
        const floor = floorOfRoom(pose.room);
        const shares = floor >= FIRST_SHARED_FLOOR;
        if (keys !== undefined || floor !== lastFloor) {
          lastFloor = floor;
          watch(new Set(keys), shares);
          listen(
            new Set(
              heard?.filter((key) => {
                const other = floorOfRoom(key);
                return (
                  floor >= FIRST_AUDIBLE_FLOOR &&
                  other >= FIRST_AUDIBLE_FLOOR &&
                  Math.abs(other - floor) === 1 &&
                  // A player in sight brings their steps along.
                  !(
                    shares &&
                    other >= FIRST_SHARED_FLOOR &&
                    viewer.watched.has(key)
                  )
                );
              }),
            ),
          );
        }
        const ear = ashore === true ? null : pose.room;
        if (keys !== undefined || ear !== viewer.ear) {
          viewer.ear = ear;
          this.#catchUp(viewer);
        }
        const event: Presence = { id, pose };
        if (step !== undefined && floor >= FIRST_AUDIBLE_FLOOR)
          event.step = { strength: step, count: ++count };
        if (shares) {
          this.#appear({ ...event, ...worn }, pose);
          return;
        }
        leave();
        const room = this.#rooms.get(pose.room);
        if (event.step !== undefined && room !== undefined)
          this.#tread(room, event);
      },
      /** Has the page's pictures show the rooms `film` and no others. */
      film: ({ film }: Filming) => {
        viewer.filmed = new Set(film);
        this.#catchUp(viewer);
      },
      /** Has the page hear the players `hears` and no others. */
      hear: ({ hears }: Hearing) => {
        const before = viewer.hears;
        viewer.hears = new Set(hears);
        this.#audiences.settle([...before, ...viewer.hears]);
      },
      /** The rooms it watches the players in, the same set until it watches others. */
      watched: () => (viewer.shares ? viewer.watched : NOTHING),
      /** Has the body be whoever wears `badge`, nobody for null, their hands empty. */
      wear: (badge: string | null) => {
        if ((worn.badge ?? null) === badge) return;
        if (badge === null) talk.stop();
        puts(badge === null ? {} : { badge });
      },
      /** Has the body hold up a match it struck at `epochMs`. */
      strike: (epochMs: number) => {
        puts({ ...worn, struck: epochMs });
      },
      /** Has those who see the body told what it says at `now`; whoever wears no badge, or stands where players do not meet, says nothing. */
      talk: (said: Talking, now: number) => {
        if (worn.badge !== undefined && this.#stands.has(id))
          talk.say(said, now);
      },
      /** Takes the body out of its room, its eye staying on what it watches. */
      leave,
      close: () => {
        this.#audiences.leave(id);
        leave();
        watch(new Set(), false);
        listen(new Set());
        this.#viewers.delete(viewer);
        for (const { told } of this.#beings.values()) told.delete(viewer);
      },
    };
  }
}
