'use client';

import { useEffect, useRef, useState } from 'react';

import type { WithText } from '@/kernel/shared/typings';

import { laidOut } from '../../language';
import classes from './insides.module.scss';

type PaperProps = WithText & {
  /** What somebody has written over it; null where it shows what the machine holds. */
  draft: string | null;
  onDraft: (draft: string | null) => void;
  /** Says it to the machine, and whether the machine holds it now. */
  onSay: (text: string) => boolean;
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
export function Paper({ text, draft, onDraft, onSay }: PaperProps) {
  const [copied, setCopied] = useState<keyof typeof COPIED>('no');
  const pausingRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hush = (): void => {
    clearTimeout(pausingRef.current);
  };
  useEffect(() => hush, []);
  // What was being written is given up once the paper is somebody else's to fill.
  useEffect(() => {
    if (draft === null) hush();
  }, [draft]);
  const write = (written: string): void => {
    onDraft(written);
    hush();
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
        value={draft ?? laidOut(text)}
        onChange={(event) => {
          write(event.target.value);
        }}
        onBlur={() => {
          if (draft !== null && onSay(draft)) onDraft(null);
        }}
      />
      <button type="button" onClick={copy}>
        {COPIED[copied]}
      </button>
    </div>
  );
}
