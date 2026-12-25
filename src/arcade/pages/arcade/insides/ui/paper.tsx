'use client';

import { useEffect, useRef, useState } from 'react';

import type { WithText } from '@/kernel/shared/typings';

import type { Trouble } from '@/arcade/widgets/machine';

import { troubleOf } from '../../language';
import classes from './insides.module.scss';

type PaperProps = WithText & {
  trouble: Trouble | null;
  onSay: (text: string) => void;
};

/** Milliseconds somebody stops typing for before the machine takes them at their word. */
const PAUSE = 450;

const SENTENCE = 'The sentence. Change it and the game changes.';

const COPIED = {
  no: 'Copy a link to it',
  yes: 'Copied',
  failed: 'Copy the address above',
};

/** The sentence itself, on the paper stuck inside the door, where it can be written over. */
export function Paper({ text, trouble, onSay }: PaperProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState<keyof typeof COPIED>('no');
  const pausingRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(pausingRef.current);
    },
    [],
  );
  const write = (written: string): void => {
    setDraft(written);
    clearTimeout(pausingRef.current);
    pausingRef.current = setTimeout(() => {
      onSay(written);
    }, PAUSE);
  };
  const copy = (): void => {
    navigator.clipboard.writeText(globalThis.location.href).then(
      () => {
        setCopied('yes');
      },
      () => {
        // The browser keeps its clipboard to itself.
        setCopied('failed');
      },
    );
  };
  return (
    <div className={classes['paper']}>
      <textarea
        aria-label={SENTENCE}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        value={draft ?? text}
        onChange={(event) => {
          write(event.target.value);
        }}
        onBlur={() => {
          if (trouble === null) setDraft(null);
        }}
      />
      {trouble !== null && (
        <p className={classes['trouble']} role="alert">
          {troubleOf(trouble)}
        </p>
      )}
      <button type="button" onClick={copy}>
        {COPIED[copied]}
      </button>
    </div>
  );
}
