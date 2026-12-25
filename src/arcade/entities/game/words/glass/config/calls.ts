import type { Voice } from '../../speech';

/** What each voice says when a round is won. */
export const WON: Record<Voice, readonly string[]> = {
  plain: [
    'YOU WIN.',
    'WELL DONE, {Y.one}.',
    '{at} IS SAFE. FOR NOW.',
    'THAT IS THAT.',
    'NOT BAD FOR {Y.a}.',
  ],
  eager: [
    'VERY GOOD {Y.one}.',
    'EVERYBODY IS HAPPY.',
    'YOU DO IT. WE CRY.',
    'BEST {Y.one} EVER.',
    'NOW ONE MORE, OK?',
  ],
  stern: [
    'SATISFACTORY.',
    'THE {Y.one} MAY PROCEED.',
    'YOUR WORK HAS BEEN NOTED.',
    'DO NOT EXPECT A MEDAL.',
    'NEXT.',
  ],
  loud: [
    'WHAT {Y.a}!',
    '{Y.one} WINS!',
    'NOTHING STOPS {Y.a}!',
    'AGAIN! AGAIN!',
    'RING THE BELLS!',
  ],
  polite: [
    'HOW VERY KIND OF YOU.',
    'THANK YOU, {Y.one}.',
    'THAT WAS LOVELY. ONE MORE?',
    'YOU REALLY SHOULD NOT HAVE.',
    'WE ARE SO GRATEFUL.',
  ],
};

/** And when the game is lost. */
export const LOST: Record<Voice, readonly string[]> = {
  plain: [
    'YOU LOSE.',
    'GOOD NIGHT, {Y.one}.',
    'ANOTHER {Y.one} GONE.',
    '{at} WILL MISS YOU.',
    'THERE GOES THE {Y.one}.',
  ],
  eager: [
    'OH NO, {Y.one}.',
    'VERY SAD {Y.one}.',
    'TODAY IS NOT YOUR DAY.',
    'WE TELL YOUR MOTHER, OK?',
    'SORRY. ONE MORE COIN?',
  ],
  stern: [
    'UNSATISFACTORY.',
    'THE {Y.one} IS DISMISSED.',
    'THIS WILL GO ON YOUR RECORD.',
    'SEND IN THE NEXT {Y.one}.',
    'HAND IN YOUR KEYS.',
  ],
  loud: [
    'SPLAT!',
    '{Y.one} DOWN!',
    'IS THAT ALL YOU HAVE?',
    'CRUSHED! COIN! AGAIN!',
    'SO MUCH FOR THE {Y.one}!',
  ],
  polite: [
    'OH DEAR.',
    'DO TRY AGAIN, {Y.one}.',
    'NOBODY BLAMES YOU.',
    'IT HAPPENS TO THE BEST.',
    'THERE, THERE, {Y.one}.',
  ],
};
