import { useId, useRef, useState } from 'react';

import { readTake, written } from '@/hide-and-seek/widgets/round';

import type COPY from '../config/messages/en.json';
import classes from './settings.module.scss';
import type { WithPlayed } from './use-game';

type RoundAsTextProps = WithPlayed & { copy: (typeof COPY)['text'] };

/** Takes the round out as a line of text, and one such line in to be watched. */
export function RoundAsText({ played, copy }: RoundAsTextProps) {
  const id = useId();
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [said, setSaid] = useState<string | null>(null);

  const onCopy = (): void => {
    const take = played.take();
    if (take === null) return;
    const line = written(take);
    // It stays in the box, to be copied by hand where the clipboard is refused.
    setText(line);
    navigator.clipboard.writeText(line).then(
      () => {
        setSaid(copy.copied);
      },
      () => {
        setSaid(copy.refused);
        boxRef.current?.select();
      },
    );
  };
  const onWatch = (): void => {
    const take = readTake(text);
    setSaid(take === null ? copy.broken : null);
    if (take !== null) played.watch(take);
  };

  return (
    <div>
      <label htmlFor={id}>
        <span className={classes['title']}>{copy.title}</span>
        <span className={classes['about']}>{copy.about}</span>
        <textarea
          {...{ id }}
          aria-label={copy.title}
          ref={boxRef}
          rows={3}
          spellCheck={false}
          value={text}
          onChange={({ target }) => {
            setText(target.value);
          }}
        />
      </label>
      <div className={classes['place']}>
        <button type="button" onClick={onCopy}>
          {copy.copy}
        </button>
        <button type="button" onClick={onWatch}>
          {copy.watch}
        </button>
      </div>
      <output>{said}</output>
    </div>
  );
}
