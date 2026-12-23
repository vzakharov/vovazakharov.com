'use client';

import './mantine-sheets';

import { Group, MantineProvider, Modal, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import type { WithOnClose } from '@/kernel/shared/typings';

import {
  type Carried,
  MATCHES,
  type Purse,
} from '@/cube/shared/backend-protocol';

import type COPY from '../config/messages/en.json';
import { Cubles } from './cubles-mark';

/** How an item looks in the list, and how many it came with. */
const KINDS: Record<Carried['item'], { mark: ReactNode; whole: number }> = {
  matchbox: { mark: <MatchboxMark />, whole: MATCHES },
};

/** A matchbox standing open, a match out of it. */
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

type InventoryProps = WithOnClose & {
  opened: boolean;
  /** What the signed-in player holds; null while nobody is signed in. */
  purse: Purse | null;
  copy: (typeof COPY)['inventory'];
  /** What cubles are called. */
  cubles: string;
};

/** What the player carries, each thing with how much of it is left, and their cubles. */
export function Inventory({
  opened,
  purse,
  copy,
  cubles,
  onClose,
}: InventoryProps) {
  return (
    <MantineProvider forceColorScheme="dark">
      <Modal
        {...{ opened, onClose }}
        title={copy.title}
        closeButtonProps={{ 'aria-label': copy.close }}
        centered
      >
        <Stack gap="md">
          {purse === null ? (
            <Text>{copy.nobody}</Text>
          ) : (
            <>
              {purse.carried.length === 0 && <Text>{copy.empty}</Text>}
              {purse.carried.map(({ item, left }, index) => {
                const { mark, whole } = KINDS[item];
                return (
                  <Group
                    key={`${item}/${String(index)}`}
                    gap="md"
                    wrap="nowrap"
                  >
                    {mark}
                    <div>
                      <Text fw={700}>{copy.items[item].name}</Text>
                      <Text size="sm" c="dimmed">
                        {fillSlots(copy.items[item].left, { left, whole })}
                      </Text>
                    </div>
                  </Group>
                );
              })}
              <Text size="sm" c="dimmed">
                {fillSlots(copy.balance, {
                  balance: <Cubles sum={purse.balance} label={cubles} />,
                })}
              </Text>
            </>
          )}
        </Stack>
      </Modal>
    </MantineProvider>
  );
}
