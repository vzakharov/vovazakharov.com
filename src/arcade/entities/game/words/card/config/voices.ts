import type { Voice } from '../../speech';

/** How each voice puts to the player what is wanted; `{VP}` is that, as an order. */
export const WAYS_TO_ASK: Record<Voice, readonly string[]> = {
  plain: ['{VP}.', '{VP}.', '{VP}. THAT IS ALL.', 'YOUR JOB: {VP}.'],
  eager: [
    'PLEASE {VP}.',
    'YOU MUST {VP}. OK?',
    '{VP}. VERY FUN.',
    'TODAY WE {VP}.',
  ],
  stern: [
    'YOU ARE REQUIRED TO {VP}.',
    '{VP}. NO EXCUSES.',
    'PLAYERS SHALL {VP}.',
    '{VP}, AS PER REGULATIONS.',
  ],
  loud: ['{VP}.', '{VP}. NOW.', 'CAN YOU {VP}?', '{VP}, IF YOU DARE.'],
  polite: [
    'KINDLY {VP}.',
    'WOULD YOU {VP}? THANK YOU.',
    '{VP}, IF YOU WOULD BE SO GOOD.',
    'IF IT IS NO TROUBLE, {VP}.',
  ],
};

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
    'YOU AND {K} SHOULD NOT MEET.',
  ],
};
