import type { CarriedPen } from '@/cube/shared/backend-protocol';
import type { Held } from '@/cube/entities/ledger';

import type COPY from '../config/messages/en.json';
import { JotterRow } from './jotter-row';
import { PenIcon } from './pen-icon';

export type WithJotterCopy = { copy: (typeof COPY)['jotter'] };

/** The pens a player carries, and the words to name them by. */
export type WithNamedPens = WithJotterCopy & { pens: Held['pens'] };

type JotterPensProps = WithNamedPens & {
  /** Where the row is laid. */
  className: string;
  /** The one of `pens` that draws. */
  inUse: CarriedPen;
  /** Hears which is taken, by the room it was found in. */
  onTake: (room: string) => void;
};

/** The pens a player carries, in the order found, to take one of. */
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
      choices={pens.map(({ room, ...inked }, i) => ({
        key: room,
        called: copy.pen[inked.kind]
          .replace('{nth}', String(i + 1))
          .replace('{all}', String(pens.length)),
        look: <PenIcon {...inked} isInUse={room === inUse.room} />,
      }))}
      inUse={inUse.room}
      onChoose={onTake}
    />
  );
}
