import { wgsl } from '@/gpu/shared/shader';

import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { COACH } from '@/cube/entities/world';

/**
 * What a face of a carriage does besides being there: `leading` and `trailing`
 * are leaves of a door, sliding ahead and back as it opens; `driver` is who
 * drives, in the cab that leads alone; the last three shine, a `beam` ahead of
 * the train and red behind it, and a `sign` shows what it is lettered with.
 */
export const COACH_PARTS = [
  'fixed',
  'leading',
  'trailing',
  'driver',
  'pane',
  'lamp',
  'beam',
  'sign',
] as const;
export type CoachPart = (typeof COACH_PARTS)[number];

/** The same to the shader, as a face's vertices tell it. */
export const TRAIN_PARTS = wgsl(
  'lib/train-parts',
  /* wgsl */ `
${COACH_PARTS.map(
  (part, nth) => `const ${part.toUpperCase()}_PART: u32 = ${String(nth)}u;`,
).join('\n')}

/// How far a carriage's side is from its middle, in metres.
const COACH_HALF = ${(COACH.half * ROOM_METRES).toFixed(4)};
`,
);
