/** Red, green and blue, each from 0 to 255. */
export type Rgb = readonly [number, number, number];

const encoded = (light: number): number => {
  const share = Math.max(0, Math.min(1, light));
  return Math.round(
    255 *
      (share <= 0.003_130_8
        ? 12.92 * share
        : 1.055 * share ** (1 / 2.4) - 0.055),
  );
};

/** The colour as light as `light`, as strong as `strong` and of `hue` in degrees, by OKLCH: equal numbers look equally light. */
export function tone(light: number, strong: number, hue: number): Rgb {
  const turn = (hue * Math.PI) / 180;
  const [a, b] = [strong * Math.cos(turn), strong * Math.sin(turn)];
  const l = (light + 0.396_337_777_4 * a + 0.215_803_757_3 * b) ** 3;
  const m = (light - 0.105_561_345_8 * a - 0.063_854_172_8 * b) ** 3;
  const s = (light - 0.089_484_177_5 * a - 1.291_485_548 * b) ** 3;
  return [
    encoded(4.076_741_662_1 * l - 3.307_711_591_3 * m + 0.230_969_929_2 * s),
    encoded(-1.268_438_004_6 * l + 2.609_757_401_1 * m - 0.341_319_396_5 * s),
    encoded(-0.004_196_086_3 * l - 0.703_418_614_7 * m + 1.707_614_701 * s),
  ];
}

export const blend = (from: Rgb, to: Rgb, share: number): Rgb => [
  Math.round(from[0] + (to[0] - from[0]) * share),
  Math.round(from[1] + (to[1] - from[1]) * share),
  Math.round(from[2] + (to[2] - from[2]) * share),
];

/** How light a colour looks, from 0 to 1. */
export const lightOf = ([red, green, blue]: Rgb): number =>
  (0.299 * red + 0.587 * green + 0.114 * blue) / 255;

/** How far two colours stand apart for whoever reads one on the other: from 1, not at all, to 21. */
export function contrast(one: Rgb, other: Rgb): number {
  const glow = (colour: Rgb): number => {
    const [red, green, blue] = colour.map((gun) => {
      const share = gun / 255;
      return share <= 0.040_45
        ? share / 12.92
        : ((share + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
  };
  const [a, b] = [glow(one), glow(other)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** `colour` as a chip that has only `levels` strengths of each gun shows it. */
export const steppedTo = (levels: number, colour: Rgb): Rgb => {
  const step = 255 / (levels - 1);
  const near = (value: number): number =>
    Math.round(Math.round(value / step) * step);
  return [near(colour[0]), near(colour[1]), near(colour[2])];
};
