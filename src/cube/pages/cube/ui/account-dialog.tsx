'use client';

import './mantine-sheets';

import { Button, MantineProvider, Modal, Stack, Text } from '@mantine/core';

import { fillSlots } from '@/kernel/shared/i18n';
import type { WithOnClose } from '@/kernel/shared/typings';

import { type Held, type Identity, logOut } from '@/cube/features/account';

import type COPY from '../config/messages/en.json';
import { formatCubes } from '../lib/figures';
import { Cubes } from './cubes-mark';
import { forgetGoogle, GoogleSignIn } from './google-sign-in';

type WithCopy = { copy: (typeof COPY)['account'] };

type WithHeld = { held: Held };

/** The mark's spoken name. */
type WithCubes = { cubes: string };

type AccountDialogProps = WithOnClose &
  WithCopy &
  WithHeld &
  WithCubes & { opened: boolean };

/**
 * A signed-in account: what it holds, the ID it is kept under — which a
 * request to delete it names — and the way out.
 */
function SignedIn({
  held,
  copy,
  cubes,
  identity: { id },
}: WithCopy & WithHeld & WithCubes & { identity: Identity }) {
  return (
    <Stack gap="sm">
      <Text size="xl" fw={700}>
        <Cubes count={held.wallet.balance} label={cubes} />
      </Text>
      <Text size="xs" c="dimmed">
        {fillSlots(copy.id, { id })}
      </Text>
      {!held.storable && (
        <Text size="sm" c="dimmed">
          {copy.unstorable}
        </Text>
      )}
      <Button
        variant="subtle"
        onClick={() => {
          forgetGoogle();
          logOut();
        }}
      >
        {copy.logOut}
      </Button>
    </Stack>
  );
}

/**
 * The account dialog: signed out, why to sign in and Google's button; signed
 * in, the balance.
 */
export function AccountDialog({
  opened,
  held,
  copy,
  cubes,
  onClose,
}: AccountDialogProps) {
  const { identity, pending } = held;
  return (
    <MantineProvider forceColorScheme="dark">
      <Modal
        {...{ opened, onClose }}
        title={identity === null ? copy.titleOut : copy.titleIn}
        closeButtonProps={{ 'aria-label': copy.close }}
        centered
      >
        <Stack gap="sm">
          {identity === null && pending > 0 && (
            <Text fw={700}>
              {fillSlots(copy.pending, { count: formatCubes(pending) })}
            </Text>
          )}
          {identity === null ? (
            <>
              <Text size="sm">{copy.why}</Text>
              <GoogleSignIn />
            </>
          ) : (
            <SignedIn {...{ held, copy, cubes, identity }} />
          )}
        </Stack>
      </Modal>
    </MantineProvider>
  );
}
