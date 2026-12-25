'use client';

import '@/cube/shared/dialog-sheets';

import { Button, MantineProvider, Modal, Stack, Text } from '@mantine/core';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';
import { pick } from '@/kernel/shared/lib/collections';

import type { Matchbox } from '@/cube/shared/backend-protocol';
import { Cubles, type CublesDialog } from '@/cube/entities/cubles';
import type { MatchOrder } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import { laidOut, slotKeyOf } from '../lib/slots';
import { MatchboxLabel } from './matchbox-label';
import classes from './matchboxes.module.scss';
import { Sins, type WithSins } from './sins';
import type { Carried } from './walk-contract';

/** Hears what is to become of a matchbox. */
type Ordering = { onOrder: (order: MatchOrder) => void };

type KeptProps = Ordering & {
  box: Matchbox;
  /** The key that takes it out, null where it has none. */
  slot: string | null;
  isOut: boolean;
  copy: (typeof COPY)['inventory']['matchbox'];
};

/** A matchbox of the collection. */
function Kept({
  box: { room, matches },
  slot,
  isOut,
  copy,
  onOrder,
}: KeptProps) {
  const { none, one, left, takeOut, view, putBack } = copy;
  const isEmpty = matches === 0;
  const count = isEmpty
    ? none
    : matches === 1
      ? one
      : fillSlots(left, { left: matches });
  return (
    <li className={cx(classes['kept'], isEmpty && classes['keptEmpty'])}>
      <MatchboxLabel foundIn={room} className={classes['label']} />
      <div className={classes['keptLine']}>
        <Text size="sm" {...(isEmpty && { c: 'dimmed' })}>
          {count}
        </Text>
        {slot !== null && <kbd className={classes['keptKey']}>{slot}</kbd>}
      </div>
      <Button
        size="xs"
        variant={isOut ? 'filled' : 'default'}
        onClick={() => {
          onOrder(isOut ? 'away' : isEmpty ? { view: room } : { box: room });
        }}
      >
        {isOut ? putBack : isEmpty ? view : takeOut}
      </Button>
    </li>
  );
}

type InventoryProps = CublesDialog &
  Carried &
  WithSins &
  Ordering & {
    copy: (typeof COPY)['inventory'];
  };

/** What the player carries: every matchbox they found, with how many matches are in it, the empty ones last, and their cubles. */
export function Inventory({
  opened,
  held,
  out,
  copy,
  cubles,
  sins,
  onClose,
  onOrder,
}: InventoryProps) {
  const { matchbox, close, nobody, empty, balance } = copy;
  return (
    <MantineProvider forceColorScheme="dark">
      <Modal
        {...{ opened, onClose }}
        {...pick(copy, 'title')}
        closeButtonProps={{ 'aria-label': close }}
        centered
        size="xl"
      >
        <Stack gap="md">
          {held === null ? (
            <Text>{nobody}</Text>
          ) : (
            <>
              {held.matchboxes.length === 0 ? (
                <Text>{empty}</Text>
              ) : (
                <ol className={classes['album']}>
                  {laidOut(held.matchboxes, out).map((box) => (
                    <Kept
                      key={box.room}
                      {...{ box, onOrder }}
                      slot={slotKeyOf(held.matchboxes, box.room, out)}
                      isOut={box.room === out}
                      copy={matchbox}
                    />
                  ))}
                </ol>
              )}
              <Text size="sm" c="dimmed">
                {fillSlots(balance, {
                  balance: <Cubles sum={held.balance} label={cubles} />,
                })}
              </Text>
              <Sins {...{ sins }} />
            </>
          )}
        </Stack>
      </Modal>
    </MantineProvider>
  );
}
