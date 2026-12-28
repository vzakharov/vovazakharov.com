import type { Trouble } from '@/arcade/widgets/machine';

/** A sentence in the address that makes no game. */
export type Unread = {
  why: Trouble;
  /** Whether the page was loaded anew on its account already. */
  isAnew: boolean;
};

/** How many of the words nobody knows are named. */
const NAMED = 3;

function whyUnknown(words: readonly string[]): string {
  const [first = '', ...more] = [...new Set(words)].map((word) => `“${word}”`);
  if (more.length === 0) {
    return `It asks for a game with the word ${first} in it, and no machine here knows it.`;
  }
  const last = more.length < NAMED ? more.pop() : 'others';
  const named = [first, ...more].slice(0, NAMED).join(', ');
  return `It asks for a game with the words ${named} and ${String(last)} in it, and no machine here knows them.`;
}

function whyUnread(why: Trouble): string {
  if ('unknown' in why) return whyUnknown(why.unknown);
  const { gene } = why;
  return gene === ''
    ? 'The words in it make no game together.'
    : `The words in it make no game together: “${gene}” does not go with the rest.`;
}

type Told = {
  why: string;
  /** What may be the matter, and what to do about it. */
  advice: string;
  /** Whether loading the page anew may help: once at most, or it would go round in circles. */
  isWorthLoading: boolean;
};

/** What to tell whoever came by a link that cannot be read. */
export const unreadOf = ({ why, isAnew }: Unread): Told => ({
  why: whyUnread(why),
  advice: isAnew
    ? 'Loading the page anew did not help. There may be a slip in the link.'
    : 'Your browser may be showing an older copy of this page.',
  isWorthLoading: !isAnew,
});
