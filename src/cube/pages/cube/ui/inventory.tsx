'use client';

import '@/cube/shared/dialog-sheets';

import { Button, MantineProvider, Modal, Stack, Text } from '@mantine/core';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

<<<<<<< HEAD
import type { Matchbox } from '@/cube/shared/backend-protocol';
import { Cubles, type CublesDialog } from '@/cube/entities/cuble';
import type { MatchOrder } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import { laidOut, slotKeyOf } from '../lib/slots';
import { MatchboxLabel } from './matchbox-label';
import classes from './matchboxes.module.scss';
=======
import { type Held, sheetKey } from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import { type Pile, pilesOf, sheetOnTop, type WithPiles } from '../lib/piles';
import { matchesIn } from '../lib/slots';
import { Cubles, type CublesDialog } from './cubles-mark';
import classes from './inventory.module.scss';
import { InventoryTabs, type OwnedKind } from './inventory-tabs';
import { MatchboxAlbum, matchesWorded, type Ordering } from './matchbox-album';
import { PenIcon } from './pen-icon';
import { SheetPile } from './sheet-pile';
>>>>>>> origin/main
import { Sins, type WithSins } from './sins';
import { useJotted } from './use-jotted';
import type { WithBoxOut } from './use-matchboxes';
import { type Jotting, SHEET_KEY } from './use-sheet';
import type { Carried } from './walk-contract';

/** What the things are shown by, and what is done with them. */
type Showing = WithBoxOut &
  Ordering &
  Jotting & { copy: (typeof COPY)['inventory'] };

/** The player's sheets in piles, and which of those the key has out. */
type Piled = WithPiles & { first: Pile | undefined };

/** `held` by what it is for: lighting with, and drawing with and on. */
const ownedKinds = (
  { matchboxes, sheets, pens }: Held,
  { piles, first }: Piled,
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
    owned: pens.length + sheets.length,
    children: (
      <div className={classes['things']}>
        {piles.map((pile) => (
          <div key={sheetKey(pile.top)} className={classes['thing']}>
            <SheetPile {...pile} />
            <Button
              size="xs"
              variant="default"
              onClick={() => {
                onJot(pile.top);
              }}
            >
              {copy.drawing.takeOut}
              {pile === first && (
                <kbd className={classes['key']}>{SHEET_KEY}</kbd>
              )}
            </Button>
          </div>
        ))}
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
  const jotted = useJotted();
  const sheets = held?.sheets ?? [];
  const piles = pilesOf(sheets, jotted);
  const top = sheetOnTop(sheets, jotted);
  const first = piles.find((pile) => pile.top === top);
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
              kinds={ownedKinds(held, { piles, first }, showing)}
              {...pick(copy, 'none')}
            />
          </Stack>
        )}
      </Modal>
    </MantineProvider>
  );
}
