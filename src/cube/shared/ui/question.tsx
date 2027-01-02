import { type ReactNode, useEffect, useId, useRef } from 'react';

import type { TitledBlock, WithOnClose } from '@/kernel/shared/typings';

import classes from './question.module.scss';

/** What hears the answer to a question: its closing is a no. */
export type Asking = WithOnClose & { onAgree: () => void };

/** Its `children` are what is asked, paragraph by paragraph. */
type QuestionProps = Asking &
  TitledBlock & {
    /** What its two answers say: the one that closes it, and the one to agree by. */
    decline: ReactNode;
    agree: ReactNode;
    /** Whether the answer to agree by cannot be given, or not again. */
    isSettled?: boolean;
  };

/** A question over the walk, and over whatever else is there, with a yes and a no. */
export function Question({
  title,
  children,
  decline,
  agree,
  isSettled = false,
  onAgree,
  onClose,
}: QuestionProps) {
  const screenRef = useRef<HTMLDialogElement>(null);
  const declineRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    screenRef.current?.showModal();
    // A stray Enter then agrees to nothing.
    declineRef.current?.focus();
  }, []);

  // The keys of the walk, and of what else is under this, wait for the answer.
  useEffect(() => {
    const screen = screenRef.current;
    const keep = (event: KeyboardEvent): void => {
      event.stopPropagation();
    };
    screen?.addEventListener('keydown', keep);
    return () => {
      screen?.removeEventListener('keydown', keep);
    };
  }, []);

  return (
    <dialog
      ref={screenRef}
      className={classes['question']}
      aria-labelledby={titleId}
      {...{ onClose }}
    >
      <h2 id={titleId} className={classes['title']}>
        {title}
      </h2>
      {children}
      <div className={classes['answers']}>
        <button ref={declineRef} type="button" onClick={onClose}>
          {decline}
        </button>
        <button
          type="button"
          className={classes['agree']}
          disabled={isSettled}
          onClick={onAgree}
        >
          {agree}
        </button>
      </div>
    </dialog>
  );
}
