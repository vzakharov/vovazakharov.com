import type { Surface } from '@/cube/shared/lib/surface';

import { BRUSHED, JET, oneOf, PLATED, type Vary } from '../../tools';

/** How many of a hundred clocks are digital, and how many square. */
const SHARE = { digital: 0.16, square: 0.24 };

/** How many of a hundred clocks with a dial have a hand for the seconds. */
const WITH_SECONDS = 0.85;

/** What the case of a clock with a dial is made of, and its paint. */
const CASES = [
  ['plastic', JET],
  ['plastic', 0xe4_e0_d4],
  ['metal', PLATED],
  ['metal', BRUSHED],
  ['wood', 0x6a_42_26],
  ['plastic', 0x9a_24_20],
] as const satisfies ReadonlyArray<readonly [Surface, number]>;

/** The paint of a dial, of what is marked on it and its slow hands, and of its second hand. */
const DIALS = [
  { face: 0xf2_f0_e8, ink: JET, quick: 0xd0_18_18 },
  { face: 0xe6_d4_a6, ink: 0x2c_1e_14, quick: 0x8c_2c_16 },
  { face: 0x18_19_1b, ink: 0xf0_ec_de, quick: 0xe8_a0_20 },
  { face: 0xc2_d4_c0, ink: 0x1e_34_2a, quick: 0xc0_30_18 },
] as const;

/** What tells the hours on a dial. */
const MARKS = ['strokes', 'minutes', 'quarters', 'roman'] as const;

/** The hour hand and the minute hand: how far each reaches and how thick it is, in metres. */
const HANDS = [
  { hours: [0.08, 0.012], minutes: [0.122, 0.008] },
  { hours: [0.076, 0.007], minutes: [0.126, 0.0045] },
  { hours: [0.086, 0.018], minutes: [0.128, 0.013] },
] as const;

/** What the digits of a digital clock are lit in. */
const LIGHTS = [0xff_30_1c, 0xff_30_1c, 0x48_ff_78, 0xff_a4_28] as const;

/** How a clock looks by its draws: a dial of twelve hours on the wall, round or square, or digits of the whole day. */
export function clockLook(vary: Vary) {
  const kind = vary(0);
  if (kind < SHARE.digital)
    return {
      kind: 'digital',
      light: oneOf<(typeof LIGHTS)[number]>(LIGHTS, vary(1)),
    } as const;
  return {
    kind: kind < SHARE.digital + SHARE.square ? 'square' : 'round',
    body: oneOf<(typeof CASES)[number]>(CASES, vary(2)),
    paints: oneOf<(typeof DIALS)[number]>(DIALS, vary(3)),
    marks: oneOf<(typeof MARKS)[number]>(MARKS, vary(4)),
    hands: oneOf<(typeof HANDS)[number]>(HANDS, vary(5)),
    hasSeconds: vary(6) < WITH_SECONDS,
  } as const;
}

export type ClockLook = ReturnType<typeof clockLook>;

export type DigitalLook = Extract<ClockLook, { kind: 'digital' }>;
export type DialLook = Exclude<ClockLook, DigitalLook>;
