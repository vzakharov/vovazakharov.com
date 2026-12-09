'use client';

import './mantine-sheets';

import { Button, MantineProvider, Modal, Stack, Text } from '@mantine/core';

import { fillSlots } from '@/kernel/shared/i18n';
import type { Openable } from '@/kernel/shared/typings';

import { type Held, type Identity, logOut } from '@/cube/features/account';

import type COPY from '../config/messages/en.json';
import { formatCubes } from '../lib/figures';
import { Cubes } from './cubes-mark';
import { forgetGoogle, GoogleSignIn } from './google-sign-in';

/** The account's words, as the badge, the dialog and the start menu say them. */
export type AccountWorded = { account: (typeof COPY)['account'] };

type WithAccountCopy = { copy: (typeof COPY)['account'] };

/** What the player holds, as the account feature tells it. */
type WithAccount = { account: Held };

/** The mark's spoken name. */
type WithCubes = { cubes: string };

type AccountDialogProps = Openable & WithAccountCopy & WithAccount & WithCubes;

/**
 * A signed-in account: what it holds, the ID it is kept under — which a
 * request to delete it names — and the way out.
 */
function SignedIn({
  account: held,
  copy,
  cubes,
  identity: { id },
}: WithAccountCopy & WithAccount & WithCubes & { identity: Identity }) {
  return (
    <Stack gap="sm">
      <Text size="xl" fw={700}>
        <Cubes sum={held.wallet.balance} label={cubes} />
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
  account: held,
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
            <SignedIn account={held} {...{ copy, cubes, identity }} />
          )}
        </Stack>
      </Modal>
    </MantineProvider>
  );
}
