import type { Lettering, News } from '@/tsim-demo/entities/race';

const PICTURE = {
  you: 'you',
  friend: 'your friend',
  layer: 'layer',
  waiting: 'waiting',
  fullStop: 'full stop',
  comma: 'comma',
};

/** The words in the picture, for whoever has keys and for whoever has fingers. */
export const LETTERING: Record<'keys' | 'touch', Lettering> = {
  keys: { ...PICTURE, goBack: '← to go back' },
  touch: { ...PICTURE, goBack: 'tap behind you to go back' },
};

const WHO = { you: 'You', friend: 'Your friend' };

/** How a sentence calls what a racer has reached. */
function called(word: string): string {
  const text = word.trim();
  return { '.': 'a full stop', ',': 'a comma' }[text] ?? `“${text}”`;
}

export function toldAs({ kind, who, word }: News): string {
  if (kind === 'ended') return `${WHO[who]} ended the sentence.`;
  if (kind === 'late') {
    return `${WHO[who]} reached ${called(word)} too late for the sky, but the brain still learns from it.`;
  }
  return who === 'you'
    ? `You said ${called(word)}.`
    : `Your friend got there first and said ${called(word)}.`;
}
