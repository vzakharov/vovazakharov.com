'use client';

import './mantine-sheets';

import { Button, MantineProvider, Modal, Stack, Text } from '@mantine/core';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

import type { Held } from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import { matchesIn } from '../lib/slots';
import { Biro } from './biro';
import { Cubles, type CublesDialog } from './cubles-mark';
import classes from './inventory.module.scss';
import { InventoryGroup, type InventoryGroupProps } from './inventory-group';
import { MatchboxAlbum, matchesWorded, type Ordering } from './matchbox-album';
import { Sins, type WithSins } from './sins';
import type { WithBoxOut } from './use-matchboxes';
import { type Jotting, SHEET_KEY } from './use-sheet';
import type { Carried } from './walk-contract';

/** What the things are shown by, and what is done with them. */
type Showing = WithBoxOut &
  Ordering &
  Jotting & { copy: (typeof COPY)['inventory'] };

/**
 * `held` by type of thing, a type there is none of left out. The matchboxes are
 * last: there is no end to them, and what came after would be out of sight.
 */
const groupsOf = (
  { sheet, pens, matchboxes }: Held,
  { out, copy, onOrder, onJot }: Showing,
): InventoryGroupProps[] =>
  [
    {
      ...pick(copy.sheet, 'title'),
      owned: sheet === null ? 0 : 1,
      children: (
        <div className={classes['things']}>
          <span className={classes['sheet']} />
          <kbd className={classes['key']}>{SHEET_KEY}</kbd>
          <Button size="xs" variant="default" onClick={onJot}>
            {copy.sheet.takeOut}
          </Button>
        </div>
      ),
    },
    {
      ...pick(copy.pens, 'title'),
      owned: pens.length,
      children: (
        <div className={classes['things']}>
          {pens.map(({ room, ...inked }) => (
            <Biro key={room} {...inked} />
          ))}
        </div>
      ),
    },
    {
      ...pick(copy.matchbox, 'title'),
      owned: matchboxes.length,
      note: matchesWorded(matchesIn(matchboxes), copy.matchbox),
      children: (
        <MatchboxAlbum
          boxes={matchboxes}
          {...{ out, onOrder }}
          copy={copy.matchbox}
        />
      ),
    },
  ].filter(({ owned }) => owned > 0);

type InventoryProps = CublesDialog & Carried & WithSins & Showing;

/**
 * What the player carries: their cubles, those held back for their drawings
 * apart, and everything else by type of thing.
 */
export function Inventory({
  opened,
  held,
  cubles,
  sins,
  onClose,
  ...showing
}: InventoryProps) {
  const { copy } = showing;
  const groups = held === null ? [] : groupsOf(held, showing);
  return (
    <MantineProvider forceColorScheme="dark">
      <Modal
        {...{ opened, onClose }}
        {...pick(copy, 'title')}
        closeButtonProps={{ 'aria-label': copy.close }}
        classNames={{ content: classes['inventory'] }}
        centered
        size="xl"
      >
        {held === null ? (
          <Text>{copy.nobody}</Text>
        ) : (
          <Stack gap="md">
            <Text size="sm" c="dimmed">
              {fillSlots(copy.balance, {
                balance: <Cubles sum={held.balance} label={cubles} />,
              })}
            </Text>
            {held.reserved > 0 && (
              <Text size="sm" c="dimmed">
                {fillSlots(copy.reserved, {
                  reserved: <Cubles sum={held.reserved} label={cubles} />,
                })}
              </Text>
            )}
            <Sins {...{ sins }} />
            {groups.length === 0 && <Text>{copy.empty}</Text>}
            {groups.map((group) => (
              <InventoryGroup key={group.title} {...group} />
            ))}
          </Stack>
        )}
      </Modal>
    </MantineProvider>
  );
}
