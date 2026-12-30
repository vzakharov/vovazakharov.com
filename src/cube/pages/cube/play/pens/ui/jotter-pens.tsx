import type { Inked } from '@/cube/shared/backend-protocol';

import type { COPY } from '../../../copy';
import { JotterRow } from './jotter-row';
import { PenIcon } from './pen-icon';

export type WithJotterCopy = { copy: (typeof COPY)['jotter'] };

/** The pens a sheet can be drawn on with, and the words to name them by. */
export type WithNamedPens = WithJotterCopy & { pens: readonly Inked[] };

type JotterPensProps = WithNamedPens & {
  /** Where the row is laid. */
  className: string;
  /** Which of `pens` draws, the first being 0. */
  inUse: number;
  /** Hears which is taken. */
  onTake: (nth: number) => void;
};

/** `pens` in a row, in their own order, to take one of. */
export function JotterPens({
  pens,
  className,
  inUse,
  copy,
  onTake,
}: JotterPensProps) {
  return (
    <JotterRow
      {...{ className }}
      label={copy.pens}
      choices={pens.map(({ kind, ink }, i) => ({
        key: String(i),
        called: copy.pen[kind]
          .replace('{nth}', String(i + 1))
          .replace('{all}', String(pens.length)),
        look: <PenIcon {...{ kind, ink }} isInUse={i === inUse} />,
      }))}
      inUse={String(inUse)}
      onChoose={(key) => {
        onTake(Number(key));
      }}
    />
  );
}
