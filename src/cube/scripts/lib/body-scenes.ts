import type { Seeded } from '@/kernel/shared/typings';

import { type Being, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import type { Sound, WithFooting } from '@/cube/shared/lib/acoustics';
import { HUNT_SPEED } from '@/cube/shared/lib/body';
import type { HeardBeing, HeardShower, Reach } from '@/cube/features/sound';

import { type BodyScene, EPOCH } from './body-mix';

/** Two rooms the scenes are heard in: a bare tiled one and a carpeted one. */
const TILED: Sound = { footing: 'tile', hum: 100, air: 0.15, echo: 1.6 };
const CARPETED: Sound = { footing: 'carpet', hum: 120, air: 0.3, echo: 0.5 };

/** Footfalls to a room's side, running and hunting. */
const FOOTFALLS = 4;

/** What else a body may be told to be: another one, on another floor. */
type Told = Partial<Seeded & WithFooting>;

const reach = (x: number, z: number, walls = 0): Reach => ({
  position: [x, 0, z],
  sidesOff: Math.hypot(x, z),
  walls,
});

/** A body in `state` since second `since`, gone `gone` room sides so far. */
const body = (
  [state, since]: readonly [Being['state'], number],
  from: Reach,
  gone: number,
  { seed = 11, footing = 'tile' }: Told = {},
): HeardBeing => ({
  id: String(seed),
  seed,
  from,
  footing,
  being: { state, since: EPOCH + since * 1000 },
  gait: gone * FOOTFALLS,
});

const showering = (from: Reach, taken: boolean): HeardShower => ({
  id: 'shower',
  seed: 5,
  from,
  taken,
});

const RUNS = 1.1;

/** A mannequin running round and round a room, `off` room sides away. */
const circling = (t: number, sidesOff: number, walls: number): Reach =>
  reach(0.35 * Math.cos(2.6 * t), -sidesOff + 0.35 * Math.sin(2.6 * t), walls);

/** One mannequin after another, eight seconds each. */
const VOICES = [11, 12, 14] as const;

export const BODY_SCENES: Record<string, BodyScene> = {
  'scream-near': {
    told: 'one mannequin on fire, running round the next room with the door open',
    seconds: 20,
    room: TILED,
    at: (t) => ({
      beings: t < 0.5 ? [] : [body(['lit', 0.5], circling(t, 1, 0), RUNS * t)],
      showers: [],
    }),
  },
  'scream-voices': {
    told: 'three mannequins, eight seconds each, to tell apart by voice',
    seconds: 24,
    room: TILED,
    at: (t) => {
      const which = Math.floor(t / 8);
      const seed = VOICES[which] ?? 11;
      return {
        beings: [
          body(['lit', which * 8], circling(t, 0.8, 0), RUNS * t, { seed }),
        ],
        showers: [],
      };
    },
  },
  'scream-far': {
    told: 'the same screaming seven rooms and four walls off, coming to three',
    seconds: 20,
    room: TILED,
    at: (t) => ({
      beings: [
        body(['lit', -30], reach(2, -7 + 0.2 * t, t < 10 ? 4 : 3), RUNS * t),
      ],
      showers: [],
    }),
  },
  'scream-passing': {
    told: 'one runs by on fire: from five rooms off, right past, and away',
    seconds: 12,
    room: TILED,
    at: (t) => {
      const x = RUNS * (t - 6);
      const walls = Math.min(3, Math.floor(Math.abs(x) / 1.2));
      return {
        beings: [body(['lit', -10], reach(x, -0.45, walls), RUNS * t)],
        showers: [],
      };
    },
  },
  'fire-to-shower': {
    told: 'it catches, runs past from left to right, reaches the shower and goes out',
    seconds: 16,
    room: TILED,
    at: (t) => {
      const x = Math.min(1.6, -1 + 0.32 * t);
      const wet = x >= 1.6;
      return {
        beings: [
          body(
            wet ? ['doused', 8.125] : ['lit', 1],
            reach(x, -0.5),
            RUNS * Math.min(t, 8.1),
          ),
        ].filter(() => t > 1),
        showers: [showering(reach(1.6, -0.5), wet)],
      };
    },
  },
  shower: {
    told: 'walking up to a running shower from three rooms off; somebody steps under it at 12 s',
    seconds: 18,
    room: TILED,
    at: (t) => ({
      beings: [],
      showers: [
        showering(
          reach(0.4, -Math.max(0.7, 3.4 - 0.3 * t), t < 4 ? 2 : t < 7 ? 1 : 0),
          t > 12 && t < 16,
        ),
      ],
    }),
  },
  hunt: {
    told: 'one hunts whoever stands still: through a wall, into the room, the lunge, the kill',
    seconds: 13,
    room: CARPETED,
    at: (t) => {
      const sidesOff = Math.max(0.35, 3.4 - HUNT_SPEED * t);
      const lunged = 9;
      return {
        beings:
          t > lunged + 0.6
            ? []
            : [
                body(
                  t < lunged ? ['hunting', -5] : ['lunging', lunged],
                  reach(
                    -0.5 * sidesOff,
                    0.86 * sidesOff,
                    sidesOff > 1.6 ? 1 : 0,
                  ),
                  HUNT_SPEED * t,
                  { footing: 'carpet' },
                ),
              ],
        showers: [],
      };
    },
    cues: [[9.6, { kind: 'kill' }]],
  },
  matches: {
    told: 'the box slid open on its matches, a match picked up, twice; two strikes that fail, one that catches, blown out; the gift of the day',
    seconds: 15,
    room: CARPETED,
    at: () => ({ beings: [], showers: [] }),
    cues: [
      [0.4, { kind: 'matchbox' }],
      [1.9, { kind: 'match-found' }],
      [3.4, { kind: 'match-found' }],
      [5.2, { kind: 'strike', catches: false }],
      [6.4, { kind: 'strike', catches: false }],
      [7.6, { kind: 'strike', catches: true }],
      [10.4, { kind: 'blow-out' }],
      [12.6, { kind: 'gift' }],
    ],
  },
  match: {
    told: `a match struck, burning its ${String(MATCH_BURNS_FOR)} seconds and going out by itself`,
    seconds: MATCH_BURNS_FOR + 3,
    room: CARPETED,
    at: (t) => ({
      beings: [],
      showers: [],
      struckAt: t < 0.5 ? null : EPOCH + 500,
    }),
    cues: [[0.5, { kind: 'strike', catches: true }]],
  },
  crowd: {
    told: 'sixteen on fire at once, the nearest at arm’s length: the loudest it gets',
    seconds: 8,
    room: TILED,
    at: (t) => ({
      beings: Array.from({ length: 16 }, (_, n) =>
        body(
          ['lit', -n],
          circling(t + n, 0.7 + n / 8, n % 3),
          RUNS * t + n / 3,
          {
            seed: 20 + n,
          },
        ),
      ),
      showers: [],
    }),
  },
};
