'use client';

import './mantine-sheets';

import { Group, MantineProvider, Modal, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import type { WithOnClose } from '@/kernel/shared/typings';

import type COPY from '../config/messages/en.json';
import { type Held, matchesOf } from '../lib/carried';
import { Cubles } from './cubles-mark';

/** A matchbox, and a match by it. */
function MatchboxMark() {
  return (
    <svg width="44" height="36" viewBox="0 0 44 36" aria-hidden>
      <path d="M4 14 34 14 34 32 4 32Z" fill="#a81410" />
      <path d="M4 14 10 9 40 9 34 14Z" fill="#c8322a" />
      <path d="M34 14 40 9 40 27 34 32Z" fill="#2c1612" />
      <path d="M8 18 30 18 30 28 8 28Z" fill="#e8d6a4" />
      <path d="M19 27 15 23 19.6 17.5 23 23Z" fill="#e25010" />
      <path d="M19 27 17 24 19.3 20.6 21 24Z" fill="#f4b41c" />
      <path d="M25 9 35 1 36 2.2 27 9Z" fill="#d8b880" />
      <circle cx="35.6" cy="1.9" r="1.9" fill="#a81410" />
    </svg>
  );
}

type ItemProps = {
  /** The thing drawn. */
  mark: ReactNode;
  name: string;
  /** How much there is of it. */
  left: ReactNode;
};

/** One thing carried. */
function Item({ mark, name, left }: ItemProps) {
  return (
    <Group gap="md" wrap="nowrap">
      {mark}
      <div>
        <Text fw={700}>{name}</Text>
        <Text size="sm" c="dimmed">
          {left}
        </Text>
      </div>
    </Group>
  );
}

type InventoryProps = WithOnClose & {
  opened: boolean;
  /** What the signed-in player has; null while nobody is signed in. */
  held: Held | null;
  copy: (typeof COPY)['inventory'];
  /** What cubles are called. */
  cubles: string;
};

/** What the player carries, each thing with how much of it is left, and their cubles. */
export function Inventory({
  opened,
  held,
  copy,
  cubles,
  onClose,
}: InventoryProps) {
  const matches = matchesOf(held);
  const { matchbox } = copy;
  return (
    <MantineProvider forceColorScheme="dark">
      <Modal
        {...{ opened, onClose }}
        title={copy.title}
        closeButtonProps={{ 'aria-label': copy.close }}
        centered
      >
        <Stack gap="md">
          {held === null ? (
            <Text>{copy.nobody}</Text>
          ) : (
            <>
              {matches === null ? (
                <Text>{copy.empty}</Text>
              ) : (
                <Item
                  mark={<MatchboxMark />}
                  name={matchbox.name}
                  left={
                    matches === 1
                      ? matchbox.one
                      : fillSlots(matchbox.left, { left: matches })
                  }
                />
              )}
              <Text size="sm" c="dimmed">
                {fillSlots(copy.balance, {
                  balance: <Cubles sum={held.balance} label={cubles} />,
                })}
              </Text>
            </>
          )}
        </Stack>
      </Modal>
    </MantineProvider>
  );
}
