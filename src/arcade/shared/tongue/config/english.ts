/** The little words of English, by what a grammar other than its own does with them. */
export const ARTICLES: ReadonlySet<string> = new Set(['THE', 'A', 'AN']);

/** What stands before the words it ties to the rest. */
export const TIES: ReadonlySet<string> = new Set(
  (
    'TO OF IN ON AT FOR BY WITH FROM INTO UNDER PAST THROUGH BEFORE ' +
    'AFTER UNTIL WITHOUT'
  ).split(' '),
);

/** The rest of the little words, which are short in any language. */
export const LITTLE: ReadonlySet<string> = new Set(
  (
    'I YOU HE SHE IT WE THEY ME THEM YOUR IS ARE BE AND OR BUT NOT NO ' +
    'IF AS SO THIS THAT ALL EVERY ONE TWO WHAT WHEN UP DOWN OUT OFF ' +
    'OVER GO DO CAN WILL YES WHO'
  ).split(' '),
);

/** How a word is bent: many of it, going on, or done. */
export type Bent = 'more' | 'going' | 'gone';

/** What looks bent and is not. */
export const UNBENT: ReadonlySet<string> = new Set(
  (
    'THIS BONUS ALWAYS NOTHING SOMETHING EVERYTHING EVENING CEILING ' +
    'HUNDRED SACRED NAKED CHAOS LENS'
  ).split(' '),
);
