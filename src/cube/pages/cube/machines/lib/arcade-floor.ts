import { themeOf } from '@/cube/entities/theme';

/** Whether floor `n` is an arcade: its machines run from the known to the new, and are lettered in Latin whatever its signs are. */
export const isArcade = (n: number): boolean =>
  themeOf(n).decor.some(({ thing }) => thing === 'arcade-cabinet');
