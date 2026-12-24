import type { News, Taught } from '@/tsim-demo/entities/race';

import classes from './tsim-demo.module.scss';

const WHO = { you: 'You', friend: 'Your friend' };

/** How a sentence calls what a racer has reached. */
function called(word: string): string {
  const text = word.trim();
  return { '.': 'a full stop', ',': 'a comma' }[text] ?? `“${text}”`;
}

type RaceNewsProps = Taught & { news: News };

/**
 * What has just happened, and what the lessons so far have done to the road
 * ahead, in the colours the picture shows it in.
 */
export function RaceNews({
  news: { kind, who, word },
  lessons,
  changes,
}: RaceNewsProps) {
  const score = ` Words so far: you ${String(lessons.you)}, your friend ${String(lessons.friend)}.`;
  if (kind === 'ended') return `${WHO[who]} ended the sentence.${score}`;
  if (kind === 'late') {
    return `${WHO[who]} reached ${called(word)} too late.${score}`;
  }
  return (
    <>
      {who === 'you' ? 'You' : 'Your friend got there first and'} said{' '}
      {called(word)}, and the brain learnt it. Its lessons so far add{' '}
      <span className={classes['added']}>{changes.added} strands</span> to the
      road ahead and take{' '}
      <span className={classes['gone']}>{changes.removed} away</span>.{score}
    </>
  );
}
