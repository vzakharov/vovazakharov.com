import { z } from 'zod';

<<<<<<< HEAD:src/gpu/shared/temporal/settings.ts
import type { CanDispose } from '@/kernel/shared/typings';

import { SHARES } from './phases';
=======
import { SHARES } from './drowsy-phases';
>>>>>>> origin/main:src/cube/pages/cube/ui/drowsy-settings.ts

/** The most the slowdown repeats a frame: past it a GPU risks a reset. */
const SLOWEST = 16;

/** The settings every resolve starts the same. */
const defaultedSchema = z.object({
  /** Whether the low pass draws: off, the frame is drawn whole each time. */
  drowsy: z.boolean(),
  /** One pixel in share×share is drawn fresh each frame. */
  share: z.literal(SHARES),
  /** How far the frame's corners darken while the low pass draws. */
  vignette: z.number().min(0).max(1),
  /** How many times over the GPU draws each frame, to stand in for a slower one. */
  slowdown: z.number().min(1).max(SLOWEST),
});

const settingsSchema = defaultedSchema.extend({
  /** 0 holds the history to the fresh view, 1 lets it lag and smear. */
  drowsiness: z.number().min(0).max(1),
});

type DrowsySettings = z.infer<typeof settingsSchema>;

const DEFAULTS: z.infer<typeof defaultedSchema> = {
  drowsy: true,
  share: 3,
  vignette: 0.35,
  slowdown: 1,
};

type Settled = {
  /** Every setting as it now stands, which the next frame is drawn by. */
  settings: () => DrowsySettings;
};

/**
 * The console's knobs: each setter takes one setting, throws on a bad value,
 * and returns every setting as it now stands, which the console prints.
 */
type DrowsyConsole = Settled & {
  setDrowsy: (on: unknown) => DrowsySettings;
  setShare: (share: unknown) => DrowsySettings;
  setDrowsiness: (drowsiness: unknown) => DrowsySettings;
  setVignette: (vignette: unknown) => DrowsySettings;
  setSlowdown: (slowdown: unknown) => DrowsySettings;
};

export type Drowsiness = Settled & { console: DrowsyConsole };

/** `candidate` parsed; a bad value throws with the schema's words. */
const settled = (candidate: Record<keyof DrowsySettings, unknown>) => {
  const result = settingsSchema.safeParse(candidate);
  if (!result.success) throw new Error(z.prettifyError(result.error));
  return result.data;
};

/**
 * Settings at their defaults and drowsiness at `start`, held for the life of
 * what made them.
 */
export function drowsiness(start: number): Drowsiness {
  let current = settled({ ...DEFAULTS, drowsiness: start });
  const setter =
    (key: keyof DrowsySettings) =>
    (value: unknown): DrowsySettings => {
      current = settled({ ...current, [key]: value });
      return current;
    };
  return {
    settings: () => current,
    console: {
      setDrowsy: setter('drowsy'),
      setShare: setter('share'),
      setDrowsiness: setter('drowsiness'),
      setVignette: setter('vignette'),
      setSlowdown: setter('slowdown'),
      settings: () => current,
    },
  };
}
<<<<<<< HEAD:src/gpu/shared/temporal/settings.ts

/** Puts `knobs` on the page as the global `name` until disposed. */
export function installConsole(knobs: object, name: string): CanDispose {
  Reflect.set(globalThis, name, knobs);
  return {
    dispose: () => {
      if (Reflect.get(globalThis, name) === knobs) {
        Reflect.deleteProperty(globalThis, name);
      }
    },
  };
}
=======
>>>>>>> origin/main:src/cube/pages/cube/ui/drowsy-settings.ts
