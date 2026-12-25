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
