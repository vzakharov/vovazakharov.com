import { Button, Text } from '@mantine/core';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';

import type { Matchbox } from '@/cube/shared/backend-protocol';
import type { MatchOrder } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import { laidOut, slotKeyOf } from '../lib/slots';
import inventory from './inventory.module.scss';
import { MatchboxLabel } from './matchbox-label';
import classes from './matchboxes.module.scss';
import type { WithBoxes } from './use-matchboxes';

type MatchboxCopy = (typeof COPY)['inventory']['matchbox'];

/** So many matches, in words. */
export const matchesWorded = (matches: number, { one, left }: MatchboxCopy) =>
  matches === 1 ? one : fillSlots(left, { left: matches });

/** Hears what is to become of a matchbox. */
export type Ordering = { onOrder: (order: MatchOrder) => void };

type WordedOrdering = Ordering & { copy: MatchboxCopy };

type KeptProps = WordedOrdering & {
  box: Matchbox;
  /** The key that takes it out, null where it has none. */
  slot: string | null;
  isOut: boolean;
};

/** A matchbox of the collection. */
function Kept({ box, slot, isOut, copy, onOrder }: KeptProps) {
  const { room, matches } = box;
  const isEmpty = matches === 0;
  return (
    <li className={cx(classes['kept'], isEmpty && classes['keptEmpty'])}>
      <MatchboxLabel foundIn={room} className={classes['label']} />
      <div className={classes['keptLine']}>
        <Text size="sm" {...(isEmpty && { c: 'dimmed' })}>
          {isEmpty ? copy.none : matchesWorded(matches, copy)}
        </Text>
        {slot !== null && <kbd className={inventory['key']}>{slot}</kbd>}
      </div>
      <Button
        size="xs"
        variant={isOut ? 'filled' : 'default'}
        onClick={() => {
          onOrder(isOut ? 'away' : isEmpty ? { view: room } : { box: room });
        }}
      >
        {isOut ? copy.putBack : isEmpty ? copy.view : copy.takeOut}
      </Button>
    </li>
  );
}

type MatchboxAlbumProps = WordedOrdering & WithBoxes;

/** The player's matchboxes, those with nothing left in them folded behind their number. */
export function MatchboxAlbum({
  boxes,
  out,
  copy,
  onOrder,
}: MatchboxAlbumProps) {
  const { atHand, empties } = laidOut(boxes, out);
  const album = (some: readonly Matchbox[]) =>
    some.length > 0 && (
      <ol className={classes['album']}>
        {some.map((box) => (
          <Kept
            key={box.room}
            {...{ box, copy, onOrder }}
            slot={slotKeyOf(boxes, box.room, out)}
            isOut={box.room === out}
          />
        ))}
      </ol>
    );
  return (
    <>
      {album(atHand)}
      {empties.length > 0 && (
        <details className={classes['fold']}>
          <summary>
            {fillSlots(copy.empties, { count: empties.length })}
          </summary>
          {album(empties)}
        </details>
      )}
    </>
  );
}
