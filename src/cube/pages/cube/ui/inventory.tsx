'use client';

import './mantine-sheets';

import {
  Button,
  Group,
  MantineProvider,
  Modal,
  Stack,
  Text,
} from '@mantine/core';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';
import { pick } from '@/kernel/shared/lib/collections';

import type { Matchbox } from '@/cube/shared/backend-protocol';
import type { MatchOrder } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import { laidOut, slotKeyOf } from '../lib/slots';
import { Biro } from './biro';
import { Cubles, type CublesDialog } from './cubles-mark';
import { MatchboxLabel } from './matchbox-label';
import classes from './matchboxes.module.scss';
import { Sins, type WithSins } from './sins';
import { SHEET_KEY } from './use-sheet';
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
    /** Has the sheet of paper out, to jot on. */
    onJot: () => void;
    copy: (typeof COPY)['inventory'];
  };

/**
 * What the player carries: every matchbox they found, with how many matches are
 * in it, the empty ones last, the sheet of paper they picked up, their pens, and
 * their cubles, those held back for their drawings apart.
 */
export function Inventory({
  opened,
  held,
  out,
  copy,
  cubles,
  sins,
  onClose,
  onOrder,
  onJot,
}: InventoryProps) {
  const { matchbox, sheet, pens, close, nobody, empty, balance, reserved } =
    copy;
  const isBare =
    held !== null &&
    held.matchboxes.length + held.pens.length === 0 &&
    held.sheet === null;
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
              {isBare && <Text>{empty}</Text>}
              {held.matchboxes.length > 0 && (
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
              {held.sheet !== null && (
                <Group justify="space-between">
                  <Text>{sheet.title}</Text>
                  <Group gap="sm">
                    <kbd className={classes['keptKey']}>{SHEET_KEY}</kbd>
                    <Button size="xs" variant="default" onClick={onJot}>
                      {sheet.takeOut}
                    </Button>
                  </Group>
                </Group>
              )}
              {held.pens.length > 0 && (
                <Group justify="space-between" wrap="nowrap">
                  <Text className={classes['pensTitle']}>
                    {held.pens.length === 1
                      ? pens.one
                      : fillSlots(pens.many, { count: held.pens.length })}
                  </Text>
                  <div className={classes['pens']}>
                    {held.pens.map(({ room, ink }) => (
                      <Biro key={room} {...{ ink }} />
                    ))}
                  </div>
                </Group>
              )}
              <Text size="sm" c="dimmed">
                {fillSlots(balance, {
                  balance: <Cubles sum={held.balance} label={cubles} />,
                })}
              </Text>
              {held.reserved > 0 && (
                <Text size="sm" c="dimmed">
                  {fillSlots(reserved, {
                    reserved: <Cubles sum={held.reserved} label={cubles} />,
                  })}
                </Text>
              )}
              <Sins {...{ sins }} />
            </>
          )}
        </Stack>
      </Modal>
    </MantineProvider>
  );
}
