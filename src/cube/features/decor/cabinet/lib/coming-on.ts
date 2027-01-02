import { clamp01 } from '@/scene/shared/lib/ease';

import { wgsl } from '@/gpu/shared/shader';

/** How many metres farther from the eye cabinets are on each second, as they come on: faster than anybody walks away. */
export const COMING_ON_SPEED = 12;

/** Seconds a cabinet takes to come on. */
const COMING_ON_SECONDS = 0.7;

/** Metres between the last cabinet wholly on and the first still dark. */
const FRONT = COMING_ON_SPEED * COMING_ON_SECONDS;

export const COMING_ON_NUMBERS = wgsl(
  'lib/coming-on',
  /* wgsl */ `
const COMING_ON_FRONT = ${FRONT.toFixed(2)};
`,
);

/** So many metres off the eye that, on within them, every cabinet is. */
export const EVERYWHERE = 1e6;

/** How far on a cabinet `off` metres away is, 0 to 1, where they are on `within` so many. */
export const onAt = (within: number, off: number): number =>
  clamp01((within - off) / FRONT);
