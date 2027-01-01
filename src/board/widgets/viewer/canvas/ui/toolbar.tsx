import { type KeyboardEvent, type RefObject, useEffect, useRef } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import { pick } from '@/kernel/shared/lib/collections';

import type { Searched } from '@/board/features/drawing';

import { COPY } from '../config/copy.ts';
import classes from './board-viewer.module.scss';

type Finding = Searched & {
  /** How many items match. */
  found: number;
};

type ToolbarProps = Readonly<{
  /** How many items were added last. */
  fresh: number;
  finding: Finding;
  onFit: () => void;
  onZoom: (factor: number) => void;
  onFresh: () => void;
  onSearch: (query: string) => void;
  onStep: (delta: number) => void;
}>;

/** Ctrl/⌘+F into the find box: the browser's own find matches text but cannot move the camera to it. */
function useFindKey(inputRef: RefObject<HTMLInputElement | null>): void {
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'f')
        return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [inputRef]);
}

export function Toolbar({
  fresh,
  finding,
  onFit,
  onZoom,
  onFresh,
  onSearch,
  onStep,
}: ToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  useFindKey(inputRef);
  const { query, match, found } = finding;

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') {
      event.preventDefault();
      onStep(event.shiftKey ? -1 : 1);
    }
    if (event.key === 'Escape') {
      onSearch('');
      event.currentTarget.blur();
    }
  };

  return (
    <div className={classes['toolbar']}>
      <div className={classes['group']}>
        <button type="button" {...pick(COPY.fit, 'title')} onClick={onFit}>
          {COPY.fit.label}
        </button>
        <button
          type="button"
          {...pick(COPY.zoomOut, 'title')}
          onClick={() => {
            onZoom(0.8);
          }}
        >
          {COPY.zoomOut.label}
        </button>
        <button
          type="button"
          {...pick(COPY.zoomIn, 'title')}
          onClick={() => {
            onZoom(1.25);
          }}
        >
          {COPY.zoomIn.label}
        </button>
        {fresh > 0 && (
          <button
            type="button"
            className={classes['fresh']}
            {...pick(COPY.fresh, 'title')}
            onClick={onFresh}
          >
            {COPY.fresh.label} {fresh}
          </button>
        )}
      </div>
      <div className={cx(classes['group'], classes['find'])}>
        <input
          ref={inputRef}
          type="search"
          className={classes['query']}
          {...pick(COPY.find, 'placeholder', 'title')}
          aria-label={COPY.find.label}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            onSearch(event.currentTarget.value);
          }}
          {...{ onKeyDown }}
        />
        <span
          className={classes['count']}
          aria-live="polite"
          hidden={query.trim() === ''}
        >
          {found === 0 ? COPY.none : `${match + 1}/${found}`}
        </span>
        <button
          type="button"
          {...pick(COPY.previous, 'title')}
          aria-label={COPY.previous.label}
          onClick={() => {
            onStep(-1);
          }}
        >
          ‹
        </button>
        <button
          type="button"
          {...pick(COPY.next, 'title')}
          aria-label={COPY.next.label}
          onClick={() => {
            onStep(1);
          }}
        >
          ›
        </button>
      </div>
      <span className={classes['status']}>{COPY.status}</span>
    </div>
  );
}
