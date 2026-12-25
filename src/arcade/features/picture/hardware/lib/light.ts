import { FACE, INK, type Palette, ROW, ROWS, SKY, SLOT } from '../../colour';

/** How light each slot of a thing is where there is but one colour. */
const SLOTS = {
  [SLOT.main]: 1,
  [SLOT.shade]: 0.6,
  [SLOT.light]: 1,
  [SLOT.second]: 0.5,
  [SLOT.deep]: 0.3,
  [SLOT.dark]: 0,
  [SLOT.white]: 1,
};

/** How light every ink is, from 0 to 1, for glass that has light and no colour: what words are written in is lit whole, a screen of dots being no letter. */
export function lightsOf({ quiet }: Palette): Float32Array {
  const lights = new Float32Array(ROWS * 8);
  for (let row = ROW.scared; row < ROWS; row += 1) {
    const share = quiet.includes(row) ? 0.55 : 1;
    for (const [slot, light] of Object.entries(SLOTS)) {
      lights[row * 8 + Number(slot)] =
        row === ROW.scared ? light * 0.55 : light * share;
    }
  }
  for (let n = 0; n < SKY; n += 1) lights[INK.sky + n] = (0.4 * n) / SKY;
  for (let n = 0; n < FACE; n += 1) lights[INK.logo + n] = 1 - (0.6 * n) / FACE;
  const own = {
    [INK.text]: 1,
    [INK.dim]: 1,
    [INK.accent]: 1,
    [INK.other]: 1,
    [INK.white]: 1,
    [INK.rim]: 1,
    [INK.side]: 0.34,
    [INK.gleam]: 1,
  };
  for (const [ink, light] of Object.entries(own)) lights[Number(ink)] = light;
  return lights;
}
