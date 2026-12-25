/** How many dots every machine's glass has, across and down, whatever its hardware makes of them. */
export const GLASS = { wide: 320, tall: 240 } as const;

/** A picture in memory, `pixels` its red, green, blue and alpha, row by row. */
export type Glass = {
  readonly wide: number;
  readonly tall: number;
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
};

/** A black glass. */
export const blankGlass = (
  wide: number = GLASS.wide,
  tall: number = GLASS.tall,
): Glass => {
  const pixels = new Uint8ClampedArray(wide * tall * 4);
  for (let at = 3; at < pixels.length; at += 4) pixels[at] = 255;
  return { wide, tall, pixels };
};
