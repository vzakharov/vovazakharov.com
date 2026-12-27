import type { Edges, Loss } from '../../../design';
import type { Voice } from '../../speech';

/** How each warns of what is not to be touched on any terms. */
export const SHUNS: Record<Voice, readonly string[]> = {
  plain: [
    'DO NOT TOUCH {K.any}.',
    'KEEP AWAY FROM {K}.',
    '{K:MEAN} THE END OF YOU.',
  ],
  eager: [
    '{K:BE} NOT FRIEND.',
    'NO TOUCH {K.any}. VERY BAD.',
    '{K:BE} BAD NEWS.',
  ],
  stern: [
    '{K} MUST NOT BE TOUCHED.',
    'CONTACT WITH {K.any} IS FORBIDDEN.',
    'PLAYERS TOUCHING {K.any} WILL BE REMOVED.',
  ],
  loud: [
    'BEWARE OF {K}.',
    '{K}: ONE TOUCH AND YOU ARE DUST.',
    'ONE TOUCH OF {K.any} AND IT IS ALL OVER.',
  ],
  polite: [
    'DO AVOID {K}.',
    '{K:BE} BEST LEFT ALONE.',
    'YOU WOULD NOT CARE FOR {K}.',
  ],
};

/** What loses the game besides. */
export const LOSES: Record<Loss['when'], readonly string[]> = {
  fewer: [
    'WITH FEWER THAN {n} {K.units} YOU LOSE.',
    'NEVER BE DOWN TO FEWER THAN {n} {K.units}.',
  ],
  more: [
    'MORE THAN {n} {K.units} AND YOU LOSE.',
    'NEVER LET THERE BE MORE THAN {n} {K.units}.',
  ],
  empty: [
    'WHEN THE {meter} RUNS OUT, SO DO YOU.',
    'NO {meter}, NO {Y.one}.',
    'WATCH YOUR {meter}. IT RUNS OUT.',
  ],
  late: [
    '{at} CLOSES IN {n} SECONDS.',
    'YOU HAVE {n} SECONDS.',
    'THE BELL GOES IN {n} SECONDS.',
    'THE LAST BUS LEAVES IN {n} SECONDS.',
    'YOUR COIN IS GOOD FOR {n} SECONDS.',
  ],
  beaten: [
    'BE DONE BEFORE {K.any}.',
    'IF {K.a:BE} DONE FIRST, YOU LOSE.',
    'SECOND PLACE IS NO PLACE AT ALL.',
  ],
};

/** What is past the edge. */
export const PAST_EDGE: Record<Exclude<Edges, 'wall'>, readonly string[]> = {
  wrap: [
    'LEAVE ON ONE SIDE, COME BACK ON THE OTHER.',
    'THERE IS NO EDGE. YOU ONLY COME BACK ROUND.',
  ],
  twist: ['LEAVE ON ONE SIDE, COME BACK UPSIDE DOWN.'],
  tube: ['OUT ON THE LEFT IS IN ON THE RIGHT.'],
  void: ['DO NOT FALL OFF THE EDGE.', 'THE FLOOR ENDS AT THE EDGE. SO DO YOU.'],
};
