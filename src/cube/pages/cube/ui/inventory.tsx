'use client';

import './mantine-sheets';

import { Button, MantineProvider, Modal, Stack, Text } from '@mantine/core';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

import type { Held } from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import { matchesIn } from '../lib/slots';
import { Cubles, type CublesDialog } from './cubles-mark';
import classes from './inventory.module.scss';
import { InventoryTabs, type OwnedKind } from './inventory-tabs';
import { MatchboxAlbum, matchesWorded, type Ordering } from './matchbox-album';
import { PenIcon } from './pen-icon';
import { Sins, type WithSins } from './sins';
import type { WithBoxOut } from './use-matchboxes';
import { type Jotting, SHEET_KEY } from './use-sheet';
import type { Carried } from './walk-contract';

/** What the things are shown by, and what is done with them. */
type Showing = WithBoxOut &
  Ordering &
  Jotting & { copy: (typeof COPY)['inventory'] };

/** `held` by what it is for: lighting with, and drawing with and on. */
const ownedKinds = (
  { matchboxes, sheet, pens }: Held,
  { out, copy, onOrder, onJot }: Showing,
): OwnedKind[] => [
  {
    key: 'matchboxes',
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
  {
    key: 'drawing',
    ...pick(copy.drawing, 'title'),
    owned: pens.length + (sheet === null ? 0 : 1),
    children: (
      <div className={classes['things']}>
        {sheet !== null && (
          <div className={classes['thing']}>
            <span className={classes['sheet']} />
            <Button size="xs" variant="default" onClick={onJot}>
              {copy.drawing.takeOut}
              <kbd className={classes['key']}>{SHEET_KEY}</kbd>
            </Button>
          </div>
        )}
        {pens.map((pen) => (
          <div key={pen.room} className={classes['thing']}>
            <PenIcon {...pick(pen, 'kind', 'ink')} />
            <Button
              size="xs"
              variant="default"
              onClick={() => {
                onOrder({ pen });
              }}
            >
              {copy.drawing.view}
            </Button>
          </div>
        ))}
      </div>
    ),
  },
];

type InventoryProps = CublesDialog & Carried & WithSins & Showing;

/**
 * What the player carries: their cubles, those held back for their drawings
 * apart, and everything else on a tab for each use there is for it.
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
            <InventoryTabs
              kinds={ownedKinds(held, showing)}
              {...pick(copy, 'none')}
            />
          </Stack>
        )}
      </Modal>
    </MantineProvider>
  );
}
