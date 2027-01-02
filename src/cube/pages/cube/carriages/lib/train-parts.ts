import { wgsl } from '@/gpu/shared/shader';

import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { COACH } from '@/cube/entities/world';

import { NOSE_AT } from './frame';
import { COACH_PARTS } from './plates';

const metres = (rooms: number): string => (rooms * ROOM_METRES).toFixed(4);

/** What a face of a carriage does, as its vertices tell the shader, and the carriage's measures, in metres. */
export const TRAIN_PARTS = wgsl(
  'lib/train-parts',
  /* wgsl */ `
${COACH_PARTS.map(
  (part, nth) => `const ${part.toUpperCase()}_PART: u32 = ${String(nth)}u;`,
).join('\n')}

/// How far a carriage's side is from its middle, and its doorways from its
/// middle along it; and where its end is.
const COACH_HALF = ${metres(COACH.half)};
const COACH_DOORWAY = ${metres(COACH.doorway)};
const COACH_NOSE = ${NOSE_AT.toFixed(4)};
`,
);
