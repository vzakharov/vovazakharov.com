/** Who the player is, in one sentence. */
export const WHO = [
  'YOU ARE {Y} AT {at}.',
  'YOU ARE THE LAST {Y.one} AT {at}.',
  'IT IS NIGHT AT {at}. YOU ARE {Y}.',
  'YOU ARE {Y}. IT IS YOUR FIRST DAY.',
] as const;

/** And why that is not as good as it sounds. */
export const WHY = [
  'THERE IS LITTLE {meter} LEFT.',
  'ALL THE OTHERS WENT HOME.',
  'NOBODY ELSE WILL COME.',
  'NOBODY KNOWS WHERE {K.the} CAME FROM.',
  '{K.the} CAME IN THE NIGHT.',
  'YOU KNOW ALL THERE IS TO KNOW OF {K.many}.',
  'IT WAS ALL WELL UNTIL {K.the} CAME.',
  'THE KING HAS ASKED FOR {K.many}.',
  'YOU HAVE LOST THE KEY.',
  'YOU HAVE ONE MORE DAY.',
] as const;

/** Why, where there is somebody to blame. */
export const WHOSE_FAULT = [
  '{F.the} CAME WITH THE RAIN.',
  '{F.the} KNOW YOUR NAME.',
  'YOU LEFT THE DOOR OPEN. {F.the} CAME IN.',
  'THIS TIME {F.the} WILL NOT WAIT.',
] as const;

export const WON = [
  'YOU WIN.',
  'WELL DONE, {Y.one}.',
  'GO HOME, {Y.one}.',
  'NOW DO IT AGAIN.',
  '{at} IS SAFE.',
] as const;

export const LOST = [
  'YOU LOSE.',
  'GOOD NIGHT, {Y.one}.',
  'NO MORE {Y.one}.',
  '{at} IS NO MORE.',
  'IT IS LATE. GO HOME.',
] as const;
