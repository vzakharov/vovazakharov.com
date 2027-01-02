import { fbm } from '@/gpu/shared/shader';

/** The noise water stands on a track's bed by, and how high it is where there is none of it yet and where there is nothing else. */
export const STANDING_WATER = {
  perMetre: 0.35,
  salt: 338,
  octaves: 3,
  from: 0.66,
  to: 0.7,
} as const;

/** Whether water stands on a track's bed so many metres east and south, as its shader counts them: across 64 rooms, and over again. */
export const isPuddle = (east: number, south: number): boolean => {
  const { perMetre, salt, octaves, from, to } = STANDING_WATER;
  const deep = fbm([east * perMetre, south * perMetre], salt, octaves);
  return deep > (from + to) / 2;
};
