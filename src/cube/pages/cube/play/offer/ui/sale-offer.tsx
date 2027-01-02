'use client';

import '@/cube/shared/dialog-sheets';

import { Button, MantineProvider, Modal, Stack, Text } from '@mantine/core';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';
import type { WithOnClose } from '@/kernel/shared/typings';

import type { Priced } from '@/cube/shared/backend-protocol';
import { ROOM_HEIGHT } from '@/cube/shared/lib/room-shape';
import { Cubles } from '@/cube/entities/cuble';
import {
  calledAs,
  isOfLost,
  isSold,
  priceOf,
  type Signed,
} from '@/cube/entities/world';

import { formatLength } from '../../../boards';
import type { COPY } from '../../../copy';
import { type Asking, TaxToo } from '../../../sale';

/** Floor 1's room side, in metres; each floor's is half the one above's. */
const FLOOR_ONE_SIDE = 5;

/** What the player can pay with, and how they pay. */
type Paying = Asking & {
  /** Whether anybody is signed in. */
  known: boolean;
  /** The cubles the player holds; null until the world has said. */
  balance: number | null;
  /** Buys the room on offer. */
  onBuy: () => void;
  /** Leaves the offer for the way to sign in. */
  onSignIn: () => void;
  /** What to say while the world is out of reach. */
  away: string;
  copy: (typeof COPY)['offer'];
};

type SaleOfferProps = WithOnClose &
  Paying & {
    /** The room whose sign was pressed; null while no offer is open. */
    offer: Signed | null;
  };

type PurseProps = Paying & Priced;

/** What the player holds against `price`, and the button it allows. */
function Purse({
  known,
  balance,
  price,
  onBuy,
  onSignIn,
  asking,
  refusal,
  away,
  copy,
}: PurseProps) {
  if (!known) {
    return (
      <>
        <Text size="sm" c="dimmed">
          {copy.nobody}
        </Text>
        <Button onClick={onSignIn}>{copy.signIn}</Button>
      </>
    );
  }
  const enough = balance !== null && balance >= price;
  const why = refusal ?? (balance === null ? away : copy.short);
  return (
    <>
      {balance !== null && (
        <Text>
          {fillSlots(copy.held, {
            balance: <Cubles sum={balance} label={copy.cubles} />,
          })}
        </Text>
      )}
      {(refusal !== null || !enough) && (
        <Text size="sm" c="dimmed" aria-live="polite">
          {why}
        </Text>
      )}
      <Button onClick={onBuy} disabled={!enough} loading={asking}>
        {copy.buy}
      </Button>
    </>
  );
}

/**
 * The offer a room's sign opens: its floor, size and price in cubles, and a
 * Buy button the player's balance allows. A room already bought shows the
 * same facts, whoever it went to, and one that is lost says what became of it.
 */
export function SaleOffer({ offer, onClose, copy, ...paying }: SaleOfferProps) {
  const floor = offer?.room.n ?? null;
  const kind = offer?.sign.kind ?? 'for-sale';
  const isYours = kind === 'yours' || kind === 'was-yours';
  const side = floor === null ? 0 : FLOOR_ONE_SIDE / 2 ** (floor - 1);
  return (
    <MantineProvider forceColorScheme="dark">
      <Modal
        opened={floor !== null}
        {...{ onClose }}
        title={
          offer !== null &&
          fillSlots(isYours ? copy.titleYours : copy.title, {
            floor,
            room: calledAs(offer.room),
          })
        }
        closeButtonProps={{ 'aria-label': copy.close }}
        centered
      >
        {floor !== null && (
          <Stack gap="sm">
            <Text size="xl" fw={700}>
              {fillSlots(isSold(kind) ? copy.paid : copy.price, {
                price: (
                  <Cubles sum={priceOf('room', floor)} label={copy.cubles} />
                ),
              })}
              {!isSold(kind) && (
                <TaxToo
                  price={priceOf('room', floor)}
                  {...pick(copy, 'cubles', 'andTax')}
                />
              )}
            </Text>
            <Text c="dimmed">
              {fillSlots(copy.size, {
                side: formatLength(side),
                height: formatLength(side * ROOM_HEIGHT),
              })}
            </Text>
            {isOfLost(kind) && <Text>{copy.lost}</Text>}
            {!isSold(kind) && (
              <Purse price={priceOf('room', floor)} {...{ copy }} {...paying} />
            )}
          </Stack>
        )}
      </Modal>
    </MantineProvider>
  );
}
