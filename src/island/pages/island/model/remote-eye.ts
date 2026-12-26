import { z } from 'zod';

import { OUR_WORLD } from '@/island/entities/terrain';
import type { Scrubbing } from '@/island/features/clock';
import { type Intent, STILL } from '@/island/features/eye';
import { worldNumberSchema } from '@/island/features/flight';

const axisValueSchema = z.number().min(-1).max(1);
const limit = (v: number, max: number) => Math.max(-max, Math.min(max, v));
const movementSchema = z.number().min(-8).max(8);
const clockSchema = z.strictObject({
  scrub: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
  fast: z.boolean(),
});
const motionSchema = z.strictObject({
  shift: z.tuple([movementSchema, movementSchema]).readonly(),
  doublings: movementSchema,
  twist: movementSchema,
  nod: movementSchema,
});
const inputSchema = motionSchema.extend({
  steer: z.tuple([axisValueSchema, axisValueSchema]),
  climb: axisValueSchema,
  turn: axisValueSchema,
  tilt: axisValueSchema,
  world: worldNumberSchema.optional(),
  clock: clockSchema
    .extend({ toggle: z.int().nonnegative() })
    .or(clockSchema.extend({ running: z.boolean() }))
    .optional(),
});

type Motion = z.output<typeof motionSchema>;
function addMotion(a: Motion, b: Motion): Motion {
  return {
    shift: [a.shift[0] + b.shift[0], a.shift[1] + b.shift[1]],
    doublings: a.doublings + b.doublings,
    twist: a.twist + b.twist,
    nod: a.nod + b.nod,
  };
}

type Controls = {
  received: number;
  held: z.output<typeof inputSchema>;
  motion: Motion;
  toggle: number;
  legacyRunning: boolean;
};

const fresh = (controls: Controls, now: number) =>
  now - controls.received <= 300;

/**
 * Every guest's controls as one pair of hands on the shared eye: the scene
 * `read`s the sum of what each connection sent. Held controls expire
 * independently, so a guest who drops out stops steering, while each
 * connection keeps its toggle count until it leaves.
 */
export function remoteEye(setWorld?: (world: string) => void) {
  const peers = new Map<string, Controls>();
  let world = OUR_WORLD;
  let pending = world;
  let changed = -Infinity;
  let running = false;
  let applied = false;

  // Terrain rebuilds are expensive. Keep the latest request between rebuilds.
  const applyWorld = (now: number) => {
    if (pending === world || now - changed < 1000) return;
    world = pending;
    changed = now;
    setWorld?.(world);
  };
  const dispose = () => {
    peers.clear();
    pending = world;
    applied = running;
  };
  return {
    state: () => ({ world, running }),
    remove(peer: string) {
      peers.delete(peer);
    },
    receive(raw: unknown, peer = 'local') {
      const parsed = inputSchema.safeParse(raw);
      if (!parsed.success) return;
      const received = performance.now();
      const { clock: time, world: requested } = parsed.data;
      const previous = peers.get(peer);
      if (requested !== undefined && requested !== previous?.held.world) {
        pending = requested;
        applyWorld(received);
      }
      let toggle = previous?.toggle ?? 0;
      let legacyRunning = previous?.legacyRunning ?? false;
      if (time && 'toggle' in time && time.toggle > toggle) {
        // A dropped packet may hide multiple presses. Two cancel each other.
        if ((time.toggle - toggle) % 2 === 1) running = !running;
        toggle = time.toggle;
      } else if (time && 'running' in time && time.running !== legacyRunning) {
        legacyRunning = time.running;
        running = time.running;
      }
      const motion =
        previous && fresh(previous, received) ? previous.motion : STILL;
      peers.set(peer, {
        received,
        held: parsed.data,
        motion: addMotion(motion, parsed.data),
        toggle,
        legacyRunning,
      });
    },
    read(now = performance.now()): Intent {
      applyWorld(now);
      let right = 0,
        up = 0,
        climb = 0,
        turn = 0,
        tilt = 0;
      let motion: Motion = STILL;
      for (const controls of peers.values()) {
        if (!fresh(controls, now)) continue;
        const { held } = controls;
        right += held.steer[0];
        up += held.steer[1];
        climb += held.climb;
        turn += held.turn;
        tilt += held.tilt;
        motion = addMotion(motion, controls.motion);
        controls.motion = STILL;
      }
      return {
        steer: [limit(right, 1), limit(up, 1)],
        climb: limit(climb, 1),
        turn: limit(turn, 1),
        tilt: limit(tilt, 1),
        shift: [limit(motion.shift[0], 8), limit(motion.shift[1], 8)],
        doublings: limit(motion.doublings, 8),
        twist: limit(motion.twist, 8),
        nod: limit(motion.nod, 8),
      };
    },
    time: {
      read(now = performance.now()): Scrubbing & { toggled: boolean } {
        let sum = 0;
        let fast = false;
        for (const controls of peers.values()) {
          const time = controls.held.clock;
          if (!fresh(controls, now) || !time || time.scrub === 0) continue;
          sum += time.scrub;
          fast ||= time.fast;
        }
        const toggled = applied !== running;
        applied = running;
        return { scrub: sum > 0 ? 1 : sum < 0 ? -1 : 0, fast, toggled };
      },
      dispose,
    },
    dispose,
  };
}
