import {
  CUBE_BACKEND,
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  type Location,
  type Movement,
  PRESENCE,
  PRESENCE_SOCKET,
} from '@/cube/shared/backend-protocol';
import { type Pose, type Quad, roomKey } from '@/cube/entities/world';
import {
  type Firelight,
  firelightOf,
  someoneAt,
} from '@/cube/features/happenings';
import type { Player } from '@/cube/features/player';
import type { SoundCue } from '@/cube/features/sound';

import { inEyeRoom } from '../lib/eye-room';
import {
  type Body,
  bodyOn,
  footfall,
  MOVE_MS,
  moved,
  nearby,
  onFloor,
  type Rooms,
  standing,
  throughSlabs,
  type Track,
  type Whoever,
} from '../lib/visitors';

const PING_MS = 10_000;
const INITIAL_RETRY_MS = 1000;
const EMPTY: Rooms = new Map();

/** Connect as soon as footsteps can travel between floors. The walk continues offline. */
export function visitors(hear: (cue: SoundCue) => void) {
  const tracks = new Map<string, Track>();
  let socket: WebSocket | null = null;
  let retry = 0;
  let delay = INITIAL_RETRY_MS;
  let ping = 0;
  let pong = 0;
  let ear: Pose | null = null;
  let rooms = EMPTY;
  let audible = EMPTY;
  let seen = EMPTY;
  let beyond = EMPTY;
  let changed = true;
  let sent: Location | null = null;
  let last = 0;

  const leave = () => {
    const current = socket;
    socket = null;
    current?.close();
    tracks.clear();
    sent = null;
  };
  const lost = () => {
    leave();
    retry = performance.now() + delay;
    delay = Math.min(delay * 2, 30_000);
  };
  const connect = (now: number) => {
    try {
      const live = new WebSocket(
        `${CUBE_BACKEND.replace(/^http/, 'ws')}${PRESENCE_SOCKET.path}`,
      );
      socket = live;
      ping = now;
      pong = now;
      live.addEventListener('close', () => {
        if (socket === live) lost();
      });
      live.addEventListener('message', ({ data }: MessageEvent<unknown>) => {
        if (socket !== live || typeof data !== 'string') return;
        if (data === PRESENCE_SOCKET.pong) {
          pong = performance.now();
          delay = INITIAL_RETRY_MS;
          return;
        }
        const { id, pose, step, being } = PRESENCE.parse(JSON.parse(data));
        const room =
          pose === null
            ? undefined
            : (rooms.get(pose.room) ?? audible.get(pose.room));
        if (pose === null || room === undefined) {
          tracks.delete(id);
          return;
        }
        const at = { ...room, ...pose };
        if (rooms.has(pose.room)) {
          tracks.set(
            id,
            moved(tracks.get(id), at, performance.now(), { step, being }),
          );
        } else {
          tracks.delete(id);
        }
        if (step !== undefined && ear !== null) {
          const cue = footfall(
            ear,
            at,
            step.strength,
            `${id}/${String(step.count)}`,
          );
          if (cue !== null) hear(cue);
        }
      });
    } catch {
      lost();
    }
  };

  const hidden = () => {
    if (document.hidden) leave();
  };
  document.addEventListener('visibilitychange', hidden);
  globalThis.addEventListener('pagehide', leave);

  return {
    leave,
    view: (near: Rooms, far: Rooms = EMPTY) => {
      if (seen !== near || beyond !== far) changed = true;
      seen = near;
      beyond = far;
    },
    move: (player: Player) => {
      const pose = inEyeRoom(player.pose);
      if (pose.n < FIRST_AUDIBLE_FLOOR) {
        if (socket !== null) leave();
        return;
      }
      if (ear?.n !== pose.n && pose.n < FIRST_SHARED_FLOOR) tracks.clear();
      ear = pose;
      if (document.hidden) return;
      const now = performance.now();
      if (socket === null) {
        if (now >= retry) connect(now);
        return;
      }
      if (now - pong > 2 * PING_MS) {
        lost();
        return;
      }
      if (socket.readyState !== WebSocket.OPEN) return;
      if (now - ping >= PING_MS) {
        socket.send(PRESENCE_SOCKET.ping);
        ping = now;
      }
      const { n, u, v, yaw, eyeAbove, scale } = pose;
      const step = player.cues.find((cue) => cue.cue === 'step')?.strength;
      const room = roomKey(pose);
      const watch = changed || room !== sent?.room;
      if (
        !watch &&
        step === undefined &&
        (n < FIRST_SHARED_FLOOR ||
          now - last < MOVE_MS ||
          (sent?.u === u &&
            sent.v === v &&
            sent.yaw === yaw &&
            sent.eyeAbove === eyeAbove &&
            sent.scale === scale))
      )
        return;
      const movement: Movement = {
        pose: { room, u, v, yaw, eyeAbove, scale },
        step,
      };
      if (watch) {
        rooms = nearby(pose, seen, beyond);
        audible = throughSlabs(pose, rooms);
        movement.watch = [...rooms.keys()];
        movement.listen = [...audible.keys()];
        changed = false;
      }
      socket.send(JSON.stringify(movement));
      sent = movement.pose;
      last = now;
    },
    /** Everybody in the rooms watched, where they are drawn. */
    bodies: (): Body[] => [...standing(tracks, performance.now())],
    positions: (n: number) => onFloor(tracks.values(), n, performance.now()),
    /** The other bodies in `visible` rooms on prepared `floors` at `epochMs`, and their fires. */
    draw: (visible: Rooms, floors: ReadonlySet<number>, epochMs: number) => {
      const quads: Quad[] = [];
      const fires: Firelight[] = [];
      const now = performance.now();
      const players: Whoever[] = [...tracks.values()].flatMap(
        ({ to, being }) => (being === undefined ? [to] : []),
      );
      if (ear !== null) players.push(ear);
      for (const track of tracks.values()) {
        if (!visible.has(track.to.room) || !floors.has(track.to.n)) continue;
        const someone = bodyOn(track, now, players);
        quads.push(...someoneAt(someone, epochMs));
        const light = firelightOf(someone, epochMs);
        if (light !== null) fires.push(light);
      }
      return { quads, fires };
    },
    dispose: () => {
      document.removeEventListener('visibilitychange', hidden);
      globalThis.removeEventListener('pagehide', leave);
      leave();
    },
  };
}

export type WithVisitors = { others: ReturnType<typeof visitors> | null };
