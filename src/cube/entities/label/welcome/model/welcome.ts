import {
  type Label,
  LABEL_LONG,
  type Spot,
} from '@/cube/shared/matchbox-label';

import { rect, rule } from '../../shape';
import { cubeMark } from './mark';
import { plainly, signed } from './plain';

/** The island's sand on cream paper, and the cube's own black, grey and light. */
const INKS = {
  sand: 0xe6_b4_5e,
  black: 0x0c_0f_15,
  grey: 0x34_3a_45,
  light: 0x9a_d8_ff,
} as const;

const FIELD: Spot = [LABEL_LONG - 0.05, 0.95];

const mark = cubeMark([0, 0.42], 0.4);

/** The label of the matchbox each player is welcomed with, the one label anybody can read. */
export const WELCOME: Label = {
  paper: 0xf6_ea_cc,
  prints: [
    { paint: INKS.sand, patches: rect([-FIELD[0], -FIELD[1]], FIELD) },
    {
      paint: INKS.black,
      patches: [
        ...rule([FIELD[0] - 0.04, FIELD[1] - 0.04], 0.025),
        ...mark.side,
        ...plainly('Welcome', 0.38, -0.28),
        // A signature: without its dash the label asks to welcome them.
        ...signed('your friends at Cubeworks', 0.1, [1.18, -0.66]),
      ],
    },
    { paint: INKS.grey, patches: mark.floors },
    { paint: INKS.light, patches: mark.lines },
  ],
};
