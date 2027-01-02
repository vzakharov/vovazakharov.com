import {
  type Label,
  LABEL_LONG,
  type Spot,
} from '@/cube/shared/matchbox-label';

import { rect, rule } from '../../shape';
import { cubeMark, MARK_INKS } from './mark';
import { plainly, signed } from './plain';

/** The island's. */
const SAND = 0xe6_b4_5e;

const FIELD: Spot = [LABEL_LONG - 0.05, 0.95];

const mark = cubeMark([0, 0.42], 0.4);

/** The label of the matchbox each player is welcomed with, the one label anybody can read. */
export const WELCOME: Label = {
  paper: 0xf6_ea_cc,
  prints: [
    { paint: SAND, patches: rect([-FIELD[0], -FIELD[1]], FIELD) },
    {
      paint: MARK_INKS.side,
      patches: [
        ...rule([FIELD[0] - 0.04, FIELD[1] - 0.04], 0.025),
        ...mark.side,
        ...plainly('Welcome', 0.38, -0.28),
        // A signature: without its dash the label asks to welcome them.
        ...signed('your friends at Cubeworks', 0.1, [1.18, -0.66]),
      ],
    },
    { paint: MARK_INKS.floors, patches: mark.floors },
    { paint: MARK_INKS.lines, patches: mark.lines },
  ],
};
