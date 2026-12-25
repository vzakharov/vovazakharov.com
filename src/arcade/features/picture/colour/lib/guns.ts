import { cheapest } from '../../canvas';
import { type Rgb, steppedTo, tone } from '../model/rgb';

/** What a chip makes of a colour asked of it: how light, how strong, of which hue. */
export type Gun = (light: number, strong: number, hue: number) => Rgb;

type Primary = readonly [number, Rgb];

/** Where red, yellow, green, cyan, blue and magenta lie in degrees, and what they are of. */
const PRIMARIES: readonly [Primary, ...Primary[]] = [
  [29, [1, 0, 0]],
  [105, [1, 1, 0]],
  [143, [0, 1, 0]],
  [198, [0, 1, 1]],
  [264, [0, 0, 1]],
  [328, [1, 0, 1]],
];

export const apart = (one: number, other: number): number => {
  const gap = Math.abs(one - other) % 360;
  return Math.min(gap, 360 - gap);
};

/** The eight colours three guns make, each bright or dull. */
const eight: Gun = (light, strong, hue) => {
  if (strong < 0.045 || light > 0.9 || light < 0.2) {
    const grey = light > 0.85 ? 255 : light > 0.6 ? 170 : light > 0.33 ? 85 : 0;
    return [grey, grey, grey];
  }
  const [, on] = cheapest(PRIMARIES, ([of]) => apart(of, hue));
  const lit = light > 0.6 ? 255 : light > 0.36 ? 160 : 80;
  return [on[0] * lit, on[1] * lit, on[2] * lit];
};

const stepped =
  (levels: number): Gun =>
  (light, strong, hue) =>
    steppedTo(levels, tone(light, strong, hue));

export const GUNS = {
  eight,
  /** Two bits a gun. */
  four: stepped(4),
  /** Three bits a gun. */
  steps: stepped(8),
  free: tone,
};
export type GunName = keyof typeof GUNS;
