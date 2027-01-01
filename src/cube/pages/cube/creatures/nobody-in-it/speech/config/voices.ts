import type { Timbre } from '@/sound/shared/speech';

import type { Worn } from '../../heads';

/** It by itself: somebody's uncle, out of breath and very sure of it. */
export const ITS_VOICE: Timbre = {
  source: 'throat',
  hertz: 108,
  tract: 0.95,
  tempo: 0.86,
  airy: 0.3,
  lilt: 0.85,
  unsteady: 0.6,
};

/** How what it is on alters that: whatever has a loudspeaker talks through it, and the rest is as big inside as it sounds. */
export const AS_WORN: Partial<Record<Worn, Partial<Timbre>>> = {
  tv: { source: 'buzz', hertz: 124, tempo: 1, lilt: 1, airy: 0.1 },
  copier: { source: 'buzz', hertz: 118, lilt: 0.5 },
  payphone: { source: 'buzz', hertz: 140 },
  'server-rack': { source: 'buzz', hertz: 92, lilt: 0.15, unsteady: 0.1 },
  'vending-machine': { source: 'buzz', hertz: 84, lilt: 0.4 },
  'arcade-cabinet': { source: 'buzz', hertz: 190, tempo: 1.1, lilt: 1 },
  'cardboard-box': { hertz: 168, tract: 0.78 },
  crate: { hertz: 132, tract: 0.9 },
  'water-cooler': { hertz: 96, airy: 0.65, unsteady: 1 },
  tank: { hertz: 88, airy: 0.65, unsteady: 1 },
  monolith: { hertz: 62, tract: 1.3, tempo: 0.7, lilt: 0.5 },
  wardrobe: { hertz: 82, tract: 1.15 },
  wall: { hertz: 76, tract: 1.2, tempo: 0.78 },
  mannequin: { source: 'whisper', tempo: 0.8 },
  mirror: { source: 'whisper' },
  curtain: { airy: 0.9 },
};
