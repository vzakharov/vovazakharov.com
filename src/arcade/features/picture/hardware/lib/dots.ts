import type { Span } from '../../canvas';

/** How many dots across a canvas are as long to the eye as `side` of them down it: every glass is four by three, however many dots it has. */
export const acrossFor = (side: number, { wide, tall }: Span): number =>
  (side * wide * 3) / (tall * 4);
