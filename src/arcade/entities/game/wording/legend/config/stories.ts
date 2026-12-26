import type { Aim } from '../../../design';

// A story is who the player is, and then why that is not as good as it sounds.
// `Y` is the player, `K` what the game is about, `Q` the other thing it takes,
// `F` whoever is to be feared, `n` how many or how long.

export const WHO: readonly string[] = [
  'YOU ARE THE LAST {Y.one} AT {at}.',
  'YOU ARE {Y.a} AT {at}. IT IS YOUR FIRST DAY.',
  'NIGHT SHIFT AT {at}. YOU ARE THE {Y.one}.',
  'YOU ARE {Y.a}. YOU WERE ABOUT TO RETIRE.',
  '{at}, FOUR IN THE MORNING. ONE {Y.one} IS AWAKE.',
  'THEY SAID NO {Y.one} COULD DO IT. THEY MEANT YOU.',
  'THE OTHER {Y.many} WENT HOME. YOU DID NOT.',
  'YOU ANSWERED AN ADVERTISEMENT FOR {Y.a}.',
  'ONCE THERE WERE 40 {Y.many} AT {at}. NOW THERE IS YOU.',
  'YOU ARE {Y.a}, LIKE YOUR MOTHER BEFORE YOU.',
  'EVERY {Y.one} DREAMS OF THIS. NOT YOU.',
  'YOU ARE THE BEST {Y.one} IN TOWN. IT IS A SMALL TOWN.',
  'SOMEBODY HAS TO BE THE {Y.one}.',
  'THE LAST {Y.one} LASTED ONE NIGHT. NOW IT IS YOU.',
  'YOU WANTED TO SEE THE WORLD. YOU GOT {at}.',
  'YOU ARE {Y.a}. IT SAID SO ON THE UNIFORM.',
  'THE REAL {Y.one} IS ILL. YOU HAVE THE HAT.',
  'EVEN {Y.a} HAS TO START SOMEWHERE. YOU START AT {at}.',
  'NEW AT {at}: YOU, THE {Y.one}.',
  '{at} NEEDS {Y.a}. IT GOT YOU.',
  'YOU ARE {Y.a}. PLEASE ACT SURPRISED.',
  'YOU ARE {Y.a}. YOU TOLD EVERYONE YOU COULD DO THIS.',
];

/** Why, whatever is wanted. */
export const WHY: readonly string[] = [
  'NOBODY ELSE IS COMING.',
  'YOU HAVE LOST THE INSTRUCTIONS.',
  'YOUR SUPPER IS GETTING COLD.',
  'EVERYTHING WAS FINE UNTIL TUESDAY.',
  'YOUR UNION HAS BEEN TOLD.',
  'THE PAY IS GOOD. NOBODY HAS EVER COLLECTED IT.',
  'THE LIGHTS GO OUT AT NINE.',
  'YOU HAVE ONE GOOD SHOE.',
  'THIS IS NOT IN YOUR CONTRACT.',
  'YOUR MOTHER THINKS YOU ARE A DOCTOR.',
  'IT LOOKED EASIER ON THE POSTER.',
  'THERE WILL BE CAKE AFTERWARDS.',
  'IT IS ONLY FOR ONE NIGHT.',
  'THE MAYOR IS WATCHING.',
];

/** Why, where there is somebody to blame. */
export const WHOSE_FAULT: readonly string[] = [
  '{F.the:HAVE} OTHER PLANS.',
  '{F.the:HAVE} NOT EATEN SINCE TUESDAY.',
  '{F.the:KNOW} WHERE YOU LIVE.',
  'NOBODY MENTIONED {F.the}.',
  '{F.the:HAVE} YOUR KEYS.',
  '{F.the:BE} UP EARLY TODAY.',
  '{F.the} WERE NOT IN THE ADVERTISEMENT.',
  'YOU LEFT THE DOOR OPEN. {F.the} CAME IN.',
  '{F.the:HAVE} HEARD ABOUT YOU.',
  'THIS TIME {F.the} WILL NOT WAIT.',
  'YOU OWE {F.the} MONEY.',
];

export const WHY_BY_AIM: Record<Aim['want'], readonly string[]> = {
  none: [
    'NOBODY HAS SEEN TO {K.the} IN YEARS.',
    '{K.the:BE} YOUR DEPARTMENT.',
    '{K.the:BE} EVERYWHERE. THE GUESTS COME AT EIGHT.',
    'YOU PROMISED TO SEE TO {K.the}.',
  ],
  many: [
    'THE KING HAS ASKED FOR {n} {K.units}. HE WILL NOT ASK TWICE.',
    'YOU SAID THERE WOULD BE {n} {K.units}.',
  ],
  tally: [
    'SOMEBODY UPSTAIRS IS COUNTING.',
    'THERE IS A QUOTA.',
    'THE BOSS HAS BET ON YOU.',
  ],
  last: [
    'HELP IS ONLY {n} SECONDS AWAY.',
    'THE BUS COMES IN {n} SECONDS.',
    'THE DOOR OPENS IN {n} SECONDS. NOT BEFORE.',
  ],
  band: [
    '{K.over} IS BAD. NONE AT ALL IS WORSE.',
    'THE INSPECTOR LIKES HIS {K.many} JUST SO.',
  ],
  cover: [
    'THE FLOOR IS BARE AND THE GUESTS COME AT EIGHT.',
    'NOBODY CAN FIND THE CARPET.',
  ],
  apart: [
    '{K.the} AND {Q.the} ARE NOT ON SPEAKING TERMS.',
    'SEATING {K} BESIDE {Q} WAS YOUR IDEA.',
  ],
  together: [
    'SOMEBODY WANTS A PHOTOGRAPH OF {K.all}.',
    '{K.the:HAVE} NOT SPOKEN IN YEARS.',
    '{K.the:BE} COLD.',
  ],
  joined: [
    'THERE IS NO WAY FROM {K.the} TO {Q.a}. YET.',
    '{K.the:HAVE} WAITED LONG ENOUGH.',
  ],
  penned: [
    'SOMEBODY LEFT THE GATE OPEN. IT WAS YOU.',
    '{K.the:HAVE} BEEN OUT ALL NIGHT.',
  ],
  order: [
    'THERE IS A RIGHT WAY TO DO IT. YOU KNOW THE OTHER.',
    'THE MANUAL SAYS: ONE THING AFTER ANOTHER.',
  ],
};
