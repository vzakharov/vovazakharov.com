import { pick } from '@/kernel/shared/lib/collections';

import {
  type Aboard,
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  type Location,
  type Movement,
  type Presence,
  type Pushed,
} from '@/cube/shared/backend-protocol';
import { keeping } from '@/cube/shared/keeping';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import { worldNow } from '@/cube/shared/world-clock';
import {
  type Ajar,
  offTo,
  type Pose,
  type Room,
  roomKey,
  type Spotted,
} from '@/cube/entities/world';
import type { NearPortals } from '@/cube/features/happenings';
import type { World } from '@/cube/features/link';
import type { Player } from '@/cube/features/player';
import type { SoundCue } from '@/cube/features/sound';
import { type Talk, talkAfter } from '@/cube/features/talk';

import { inEyeRoom } from '../../../lens';
import {
  allRidden,
  type Body,
  type Bubble,
  bubblesUp,
  type CarriageNow,
  type Caught,
  caught,
  doorsKept,
  footfall,
  keepTrack,
  MOVE_MS,
  onFloor,
  pushedOpen,
  type Rooms,
  seesPlayers,
  standing,
  throughSlabs,
  type Track,
  visitorAt,
  watchedFrom,
} from '../../../others';
import { bodiesDrawn, type InView } from '../../../room';
import { lastPlaces } from '../../../start';
import { carriageNamed, underfootIn } from '../../../trains';

const EMPTY: Rooms = new Map();

/** How little a seat's place has to change for nobody to see it has. */
const UNSEEN = 1e-4;

const isSameSeat = (was: Aboard, now: Aboard): boolean =>
  (['ahead', 'right', 'turned'] as const).every(
    (way) => Math.abs(was[way] - now[way]) < UNSEEN,
  );

/** How long after the rooms are first seen the world is given to tell who is in them, in milliseconds. */
const MET_WITHIN = 3000;

/** What `pose` tells the world of a body. */
const locationOf = (pose: Pose, seat: Aboard | null = null): Location => {
  const { u, v, yaw, eyeAbove, scale } = pose;
  const at = { room: roomKey(pose), u, v, yaw, eyeAbove, scale };
  return seat === null ? at : { ...at, aboard: seat };
};

/** Whether a body is as it was, a rider's in the train that takes it along. */
function isStill(was: Location, now: Location): boolean {
  const [from, to] = [was.aboard, now.aboard];
  const isAtPlace =
    from && to
      ? isSameSeat(from, to)
      : from === to &&
        was.u === now.u &&
        was.v === now.v &&
        was.yaw === now.yaw;
  return isAtPlace && was.eyeAbove === now.eyeAbove && was.scale === now.scale;
}

/**
 * Tells `world`, and this browser for the next visit, where this page's body
 * is, and keeps the other bodies it hears of in return, `hear` sounding their
 * footsteps. The walk goes on without it.
 */
export function visitors(world: World, hear: (cue: SoundCue) => void) {
  const tracks = new Map<string, Track>();
  /** The doors each being has thrown open, kept past its own going. */
  const doors = new Map<string, Pushed[]>();
  /** What each player is heard to say, dropped with their body. */
  const talks = new Map<string, Talk>();
  let ear: Pose | null = null;
  let isOut = false;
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
  const keep = lastPlaces.walked();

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
    const kept = doorsKept(doors.get(id) ?? [], pushed, worldNow());
    if (kept.length === 0) doors.delete(id);
    else doors.set(id, kept);
  };

  /** Where the page's trains are at `epochMs`. */
  const trainsAt =
    (epochMs: number): CarriageNow =>
    (of) =>
      ear === null ? null : carriageNamed(of, ear, epochMs);
  /** The bodies followed, those on trains where they are by now. */
  const gone = (epochMs = worldNow()): ReadonlyMap<string, Track> =>
    allRidden(tracks, trainsAt(epochMs));

  const follow = (presence: Presence): void => {
    const { id, pose, step, being } = presence;
    swing(id, being?.doors ?? []);
    if (pose === null || ear === null) {
      tracks.delete(id);
      talks.delete(id);
      return;
    }
    const at = visitorAt(pose);
    if (isTracked(ear, at, being !== undefined)) {
      keepTrack(tracks, presence, at, trainsAt(worldNow()));
    } else {
      tracks.delete(id);
    }
    if (step !== undefined) {
      const key = `${id}/${String(step.count)}`;
      const footing = pose.aboard && underfootIn(pose.aboard, ear);
      // One on a train is where that is by now.
      const from = tracks.get(id)?.to ?? at;
      const cue = footfall(ear, from, step.strength, key, footing ?? undefined);
      if (cue !== null) hear(cue);
    }
  };
  const stops = [
    world.onPresence(follow),
    world.onTalked(({ id, ...said }) => {
      talks.set(
        id,
        talkAfter(talks.get(id) ?? [], said, performance.now() / 1000),
      );
    }),
  ];

  /** Keeps the connection up, and forgets what was heard over the last one. */
  const tend = (): void => {
    world.tend();
    if (world.epoch() === epoch) return;
    epoch = world.epoch();
    tracks.clear();
    talks.clear();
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
      isOut ||
      world.death() !== null ||
      (sawAt !== null && performance.now() - sawAt > MET_WITHIN),
    /** The body is `player`'s, in the `seat` of a train or in none. */
    move: (player: Player, seat: Aboard | null) => {
      tend();
      const pose = inEyeRoom(player.pose);
      ear = pose;
      isOut = false;
      // The dead have no body until they rise.
      if (world.death() !== null) return;
      const { n } = pose;
      const at = locationOf(pose, seat);
      keep(at, performance.now());
      const step =
        n < FIRST_AUDIBLE_FLOOR
          ? undefined
          : player.cues.find((cue) => cue.cue === 'step')?.strength;
      const isNewRoom = at.room !== sent?.pose.room;
      // A train goes through rooms too fast to ask about each: a rider asks
      // about all those of a stride at once.
      const watch =
        changed ||
        sent === null ||
        sent.ashore === true ||
        (isNewRoom && seat === null);
      // A signed-in player is followed on every floor, by what hunts them.
      const followed = n >= FIRST_SHARED_FLOOR || world.purse() !== null;
      if (
        !watch &&
        !isNewRoom &&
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
    /** The body is out on the island, to come back in by the doorway at `sill`; kept and told of only where that `isPlace` for its player to go on from. */
    ashore: (sill: Pose, isPlace: boolean) => {
      tend();
      isOut = true;
      if (!isPlace || world.death() !== null) return;
      keep('ashore', performance.now());
      if (sent?.ashore === true) return;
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
    bodies: (): Body[] => [...standing(gone(), performance.now())],
    /** The bubbles of whoever of them talks. */
    bubbles: (): Bubble[] => bubblesUp(gone(), talks, performance.now()),
    positions: (n: number) => onFloor(gone().values(), n, performance.now()),
    /** The other bodies in `rooms` on prepared `floors` at `epochMs`, and their fires. */
    draw: (
      view: InView,
      floors: ReadonlySet<number>,
      instant: AtEpoch & NearPortals,
    ) =>
      bodiesDrawn(
        gone(instant.epochMs),
        {
          own: ear && { id: world.told().body ?? '', at: ear },
          shows: (track) => !isElsewhere(track),
          saidBy: (id) => talks.get(id) ?? [],
          ...pick(keeping, 'hears'),
        },
        view,
        floors,
        instant,
      ),
    dispose: () => {
      for (const stop of stops) stop();
      tracks.clear();
    },
  };
}

export type WithVisitors = { others: ReturnType<typeof visitors> | null };
