import {
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  type Location,
  type Movement,
  type Presence,
  type Pushed,
} from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  type Ajar,
  type Pose,
  type Quad,
  type Room,
  roomAt,
  roomKey,
  type Spotted,
} from '@/cube/entities/world';
import {
  type Firelight,
  firelightOf,
  type NearPortals,
  someoneAt,
  standingOf,
} from '@/cube/features/happenings';
import type { Player } from '@/cube/features/player';
import type { SoundCue } from '@/cube/features/sound';

import { inEyeRoom } from '../lib/eye-room';
import { doorsKept, pushedOpen } from '../lib/pushed-doors';
import {
  type Body,
  bodyOn,
  type Caught,
  caught,
  footfall,
  MOVE_MS,
  moved,
  offTo,
  onFloor,
  seedOf,
  standing,
  type Track,
  type Whoever,
} from '../lib/visitors';
import {
  type Rooms,
  seesPlayers,
  throughSlabs,
  watchedFrom,
} from '../lib/watching';
import type { RoomsInView, Settings } from './cube-mesh';
import type { World } from './world';

/** The rooms bodies are drawn in, and what is known of them. */
type InView = RoomsInView & Settings;

const EMPTY: Rooms = new Map();

/** How long after the rooms are first seen the world is given to tell who is in them, in milliseconds. */
const MET_WITHIN = 3000;

/** What `pose` tells the world of a body. */
const locationOf = (pose: Pose): Location => {
  const { u, v, yaw, eyeAbove, scale } = pose;
  return { room: roomKey(pose), u, v, yaw, eyeAbove, scale };
};

const isStill = (was: Location, now: Location): boolean =>
  was.u === now.u &&
  was.v === now.v &&
  was.yaw === now.yaw &&
  was.eyeAbove === now.eyeAbove &&
  was.scale === now.scale;

/**
 * Tells `world` where this page's body is, and keeps the other bodies it hears
 * of in return, `hear` sounding their footsteps. The walk goes on without it.
 */
export function visitors(world: World, hear: (cue: SoundCue) => void) {
  const tracks = new Map<string, Track>();
  /** The doors each being has thrown open, kept past its own going. */
  const doors = new Map<string, Pushed[]>();
  let ear: Pose | null = null;
  let rooms = EMPTY;
  let audible = EMPTY;
  let seen = EMPTY;
  let beyond = EMPTY;
  let changed = true;
  let sent: Movement | null = null;
  let last = 0;
  /** The room of an arrival the world has yet to hear of. */
  let arrived: string | null = null;
  let epoch = world.epoch();
  /** When rooms were first seen, and whether everybody in them has been told of since. */
  let sawAt: number | null = null;
  let isMet = false;
  /** Where a being stands that something else draws. */
  let drawnElsewhere: Spotted | null = null;

  /**
   * Whether an ear in `from` keeps track of a body in `room`: a player in a
   * room watched, on a floor where they meet, and a being there or anywhere on
   * its own floor, where the world tells of those whose scream carries.
   */
  const isTracked = (from: Room, room: Room, isBeing: boolean): boolean => {
    const isWatched = rooms.has(roomKey(room));
    return isBeing
      ? isWatched || room.n === from.n
      : isWatched && seesPlayers(from.n, room.n);
  };

  /** Whether `track` is the being something else draws: the one within a room side of it. */
  const isElsewhere = ({ to, being }: Track): boolean => {
    if (drawnElsewhere === null || being === undefined) return false;
    return (
      to.n === drawnElsewhere.n && Math.hypot(...offTo(drawnElsewhere, to)) < 1
    );
  };

  /** Keeps the doors of the being `id`, told of with `pushed`. */
  const swing = (id: string, pushed: readonly Pushed[]): void => {
    const kept = doorsKept(doors.get(id) ?? [], pushed, Date.now());
    if (kept.length === 0) doors.delete(id);
    else doors.set(id, kept);
  };

  const follow = ({ id, pose, step, being: told }: Presence): void => {
    swing(id, told?.doors ?? []);
    if (pose === null || ear === null) {
      tracks.delete(id);
      return;
    }
    const room = roomAt(pose.room);
    const at = { ...room, ...pose };
    const being = told && { ...told, seed: seedOf(id) };
    if (isTracked(ear, room, being !== undefined)) {
      const now = performance.now();
      tracks.set(id, moved(tracks.get(id), at, now, { step, being }));
    } else {
      tracks.delete(id);
    }
    if (step !== undefined) {
      const cue = footfall(
        ear,
        at,
        step.strength,
        `${id}/${String(step.count)}`,
      );
      if (cue !== null) hear(cue);
    }
  };
  const stop = world.onPresence(follow);

  /** Keeps the connection up, and forgets what was heard over the last one. */
  const tend = (): void => {
    world.tend();
    if (world.epoch() === epoch) return;
    epoch = world.epoch();
    tracks.clear();
    doors.clear();
    sent = null;
  };
  const send = (movement: Movement): void => {
    const said = arrived === null ? movement : { ...movement, arrived };
    const asks = !isMet && seen !== EMPTY && movement.watch !== undefined;
    const onMet = (): void => {
      isMet = true;
    };
    if (!world.move(said, asks ? onMet : undefined)) return;
    arrived = null;
    sent = movement;
    last = performance.now();
    changed = false;
  };

  return {
    /** The walk goes on in `room` by its address: the next word of it says so. */
    arrive: (room: Room) => {
      arrived = roomKey(room);
    },
    view: (near: Rooms, far: Rooms = EMPTY) => {
      if (seen !== near || beyond !== far) changed = true;
      sawAt ??= performance.now();
      seen = near;
      beyond = far;
    },
    /**
     * Whether everybody in the rooms first seen is there to be drawn, or not to
     * be waited for: nobody is out on the island, nor beside the dead.
     */
    met: (): boolean =>
      isMet ||
      sent?.ashore === true ||
      world.death() !== null ||
      (sawAt !== null && performance.now() - sawAt > MET_WITHIN),
    move: (player: Player) => {
      tend();
      const pose = inEyeRoom(player.pose);
      ear = pose;
      // The dead have no body until they rise.
      if (world.death() !== null) return;
      const { n } = pose;
      const step =
        n < FIRST_AUDIBLE_FLOOR
          ? undefined
          : player.cues.find((cue) => cue.cue === 'step')?.strength;
      const at = locationOf(pose);
      const watch =
        changed ||
        sent === null ||
        sent.ashore === true ||
        at.room !== sent.pose.room;
      // A signed-in player is followed on every floor, by what hunts them.
      const followed = n >= FIRST_SHARED_FLOOR || world.purse() !== null;
      if (
        !watch &&
        step === undefined &&
        (!followed ||
          performance.now() - last < MOVE_MS ||
          (sent !== null && isStill(sent.pose, at)))
      )
        return;
      if (!watch) {
        send({ pose: at, step });
        return;
      }
      rooms = watchedFrom(pose, seen, beyond);
      audible = throughSlabs(pose, rooms);
      send({
        pose: at,
        step,
        watch: [...rooms.keys()],
        listen: [...audible.keys()],
      });
    },
    /** The body is out on the island, to come back in by the doorway at `sill`. */
    ashore: (sill: Pose) => {
      tend();
      if (sent?.ashore === true || world.death() !== null) return;
      tracks.clear();
      rooms = EMPTY;
      audible = EMPTY;
      send({ pose: locationOf(sill), ashore: true, watch: [], listen: [] });
    },
    /** Leaves the being that stands `at` to whoever else draws it: as it is drawn till now, null where it is not. */
    without: (at: Spotted): Caught | null => {
      drawnElsewhere = at;
      const track = [...tracks.values()].find((each) => isElsewhere(each));
      return track === undefined ? null : caught(track, performance.now());
    },
    /** The door a being throws open before the eye at `epochMs`, if any. */
    ajar: (epochMs: number): Ajar | null =>
      ear === null
        ? null
        : pushedOpen([...doors.values()].flat(), ear, seen, epochMs),
    /** Everybody in the rooms watched, where they are drawn. */
    bodies: (): Body[] => [...standing(tracks, performance.now())],
    positions: (n: number) => onFloor(tracks.values(), n, performance.now()),
    /** The other bodies in `rooms` on prepared `floors` at `epochMs`, and their fires. */
    draw: (
      { rooms: visible, settingOf }: InView,
      floors: ReadonlySet<number>,
      { epochMs, portalNear }: AtEpoch & NearPortals,
    ) => {
      const quads: Quad[] = [];
      const fires: Firelight[] = [];
      const now = performance.now();
      const players = new Map<string, Whoever>();
      for (const [id, { to, being }] of tracks) {
        if (being === undefined) players.set(id, to);
      }
      if (ear !== null) players.set(world.told().body ?? '', ear);
      for (const track of tracks.values()) {
        if (!visible.has(track.to.room) || !floors.has(track.to.n)) continue;
        if (isElsewhere(track)) continue;
        const { being, to } = track;
        const setting = being?.back === undefined ? null : settingOf(to);
        const poses =
          being?.back === undefined || setting === null
            ? null
            : standingOf(
                { setting, epochNow: epochMs / 1000, portalNear },
                being.back.beat,
              );
        const someone = { ...bodyOn(track, now, players), poses };
        quads.push(...someoneAt(someone, epochMs));
        const light = firelightOf(someone, epochMs);
        if (light !== null) fires.push(light);
      }
      return { quads, fires };
    },
    dispose: () => {
      stop();
      tracks.clear();
    },
  };
}

export type WithVisitors = { others: ReturnType<typeof visitors> | null };
