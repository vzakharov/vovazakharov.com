import {
  FACE,
  INK,
  INK_ROWS,
  type Palette,
  ROW,
  SKY,
  SLOT,
} from '../../colour';

/** How light each slot of a thing is where there is but one colour. */
const SLOTS = {
  [SLOT.main]: 1,
  [SLOT.shade]: 0.6,
  [SLOT.light]: 1,
  [SLOT.second]: 1,
  [SLOT.deep]: 0.6,
  [SLOT.dark]: 0,
  [SLOT.white]: 1,
};

/** How light every ink is, from 0 to 1, for glass that has light and no colour: what words are written in is lit whole, a screen of dots being no letter. */
export function lightsOf({ quiet }: Palette): Float32Array {
  const lights = new Float32Array(INK_ROWS * 8);
  for (const row of Array.from({ length: INK_ROWS }, (_, n) => n)) {
    if (row < ROW.scared) continue;
    const share = row === ROW.scared ? 0.55 : quiet.includes(row) ? 0.5 : 1;
    for (const [slot, light] of Object.entries(SLOTS)) {
      lights[row * 8 + Number(slot)] = light * share;
    }
  }
  for (let n = 0; n < SKY; n += 1) lights[INK.sky + n] = (0.4 * n) / SKY;
  for (let n = 0; n < FACE; n += 1) lights[INK.logo + n] = 1 - (0.4 * n) / FACE;
  const own = {
    [INK.text]: 1,
    [INK.dim]: 1,
    [INK.accent]: 1,
    [INK.other]: 1,
    [INK.white]: 1,
    [INK.rim]: 1,
    [INK.side]: 0.2,
    [INK.harm]: 1,
  };
  for (const [ink, light] of Object.entries(own)) lights[Number(ink)] = light;
  return lights;
}
