import { z } from 'zod';

import { isWorldNumber } from '@/dice/shared/roll';

import { type Intent, STILL } from '@/island/features/eye';

export const worldNumber = z.string().max(128).refine(isWorldNumber);

const axisValue = z.number().min(-1).max(1);
const limit = (v: number) => Math.max(-8, Math.min(8, v));
const movement = z.number().min(-8).max(8);
const input = z.strictObject({
  steer: z.tuple([axisValue, axisValue]),
  climb: axisValue,
  turn: axisValue,
  tilt: axisValue,
  shift: z.tuple([movement, movement]),
  doublings: movement,
  twist: movement,
  nod: movement,
  world: worldNumber.optional(),
  clock: z
    .strictObject({
      scrub: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
      fast: z.boolean(),
      running: z.boolean(),
    })
    .optional(),
});

/** Each packet replaces held controls. Add motion between frames and consume it once. */
export function remoteEye(setWorld?: (world: string) => void) {
  let held: Intent = STILL;
  let world: string | undefined;
  let changed = -Infinity;
  let received = -Infinity;
  let running = false;
  let clock: NonNullable<z.output<typeof input>['clock']> = {
    scrub: 0,
    fast: false,
    running,
  };

  const reset = () => {
    held = STILL;
    clock = { scrub: 0, fast: false, running };
  };
  return {
    receive(raw: unknown) {
      const parsed = input.safeParse(raw);
      if (!parsed.success) return;
      received = performance.now();
      const { clock: time, world: requested, ...next } = parsed.data;
      // Repeated packets are idempotent. Throttle expensive terrain rebuilds.
      if (
        requested !== undefined &&
        requested !== world &&
        received - changed >= 1000
      ) {
        world = requested;
        changed = received;
        setWorld?.(requested);
      }
      clock = time ?? { scrub: 0, fast: false, running };
      held = {
        ...next,
        shift: [
          limit(held.shift[0] + next.shift[0]),
          limit(held.shift[1] + next.shift[1]),
        ],
        doublings: limit(held.doublings + next.doublings),
        twist: limit(held.twist + next.twist),
        nod: limit(held.nod + next.nod),
      };
    },
    read(now = performance.now()): Intent {
      if (now - received > 300) reset();
      const value = held;
      const { steer, climb, turn, tilt } = value;
      held = { ...STILL, steer, climb, turn, tilt };
      return value;
    },
    time: {
      read(now = performance.now()) {
        if (now - received > 300) reset();
        const { scrub, fast } = clock;
        const toggled = running !== clock.running;
        running = clock.running;
        return { scrub, fast, toggled };
      },
      dispose: reset,
    },
    dispose: reset,
  };
}
