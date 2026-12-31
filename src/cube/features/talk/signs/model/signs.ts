/** How lips part from their corners on: round at the back of the mouth, pointed at the front. */
type Corner = 'round' | 'blunt' | 'sharp';

/**
 * A sign: what is heard as it, and how it is drawn, in ems.
 *
 * A mouth is drawn as the lips making it: taller the more `open`, wider and
 * sharper at the corners the further `front` the tongue, small and round for
 * "oo". A hum is a smooth wave, lips shut. A hiss is a jagged one, its teeth
 * finer the higher it hisses, and breath, with no teeth, only specks; a buzz
 * is a hiss with a line under it for the voice. A rest is silence: a mouth
 * snapped shut, or a space between words.
 */
export type Sign =
  | { kind: 'rest' }
  | {
      kind: 'mouth';
      /** How open and how far front it is, 0 to 1 in the speaker's own range. */
      open: number;
      front: number;
      corner: Corner;
      /** Half its width, and half its height at the middle. */
      lips: number;
      parted: number;
    }
  | { kind: 'hum'; front: number; wave: Wave }
  | {
      kind: 'hiss' | 'buzz';
      /** Where the middle of the hiss is, in hertz. */
      hertz: number;
      /** Null where it is breath. */
      wave: Wave | null;
    };

/** One hump or tooth and its fall, `ripple` along the line and `crest` either side of it. */
export type Wave = { ripple: number; crest: number };

const [LITTLE, HALF, FULL] = [0.08, 0.5, 0.95];

const back = (open: number, lips: number, parted: number): Sign => ({
  kind: 'mouth',
  open,
  front: LITTLE,
  corner: 'round',
  lips,
  parted,
});
const middle = (open: number, lips: number, parted: number): Sign => ({
  kind: 'mouth',
  open,
  front: HALF,
  corner: 'blunt',
  lips,
  parted,
});
const front = (open: number, parted: number): Sign => ({
  kind: 'mouth',
  open,
  front: FULL,
  corner: 'sharp',
  lips: 0.33,
  parted,
});

const [COARSE, FINE]: readonly [Wave, Wave] = [
  { ripple: 0.23, crest: 0.15 },
  { ripple: 0.116, crest: 0.11 },
];

/** Every sign, by the number it goes by on the wire, each beside a word it is heard in. */
export const SIGNS: readonly Sign[] = [
  // "p", "t", "k", and the spaces between words.
  { kind: 'rest' },
  // "boot", "roses", "beat".
  back(LITTLE, 0.11, 0.11),
  middle(LITTLE, 0.21, 0.09),
  front(LITTLE, 0.09),
  // "book", "bird", "bet".
  back(HALF, 0.16, 0.18),
  middle(HALF, 0.23, 0.17),
  front(HALF, 0.17),
  // "bot", "but", "bat".
  back(FULL, 0.21, 0.29),
  middle(FULL, 0.26, 0.29),
  front(FULL, 0.28),
  // "m", "n".
  { kind: 'hum', front: 0.2, wave: { ripple: 0.34, crest: 0.15 } },
  { kind: 'hum', front: 0.75, wave: { ripple: 0.23, crest: 0.12 } },
  // "h", "sh", "s".
  { kind: 'hiss', hertz: 1500, wave: null },
  { kind: 'hiss', hertz: 3000, wave: COARSE },
  { kind: 'hiss', hertz: 5000, wave: FINE },
  // "zh", "z".
  { kind: 'buzz', hertz: 2800, wave: COARSE },
  { kind: 'buzz', hertz: 4800, wave: FINE },
];

/** The number silence goes by. */
export const SILENT_SIGN = 0;

/** The sign that goes by `sign`. */
export function signOf(sign: number): Sign {
  const said = SIGNS[sign];
  if (said === undefined) throw new Error(`No sign ${String(sign)}`);
  return said;
}
