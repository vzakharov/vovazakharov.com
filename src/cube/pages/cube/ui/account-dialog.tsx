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
import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';
import type { Openable } from '@/kernel/shared/typings';

import {
  beginErase,
  cancel,
  connectDrive,
  type Held,
  type Identity,
  logOut,
  type SignInStep,
  startOver,
} from '@/cube/features/account';

import type COPY from '../config/messages/en.json';
import { formatCubles } from '../lib/figures';
import { Cubles } from './cubles-mark';
import { forgetGoogle, GoogleSignIn } from './google-sign-in';

/** The account's words, as the badge, the dialog and the start menu say them. */
export type AccountWorded = { account: (typeof COPY)['account'] };

type WithAccountCopy = { copy: (typeof COPY)['account'] };

/** What the player holds, as the account feature tells it. */
type WithAccount = { account: Held };

/** The mark's spoken name. */
type WithCubles = { cubles: string };

type AccountDialogProps = Openable & WithAccountCopy & WithAccount & WithCubles;

/** How much of a public ID the dialog shows: enough to tell two apart. */
const SHOWN_ID = 8;

/**
 * A signed-in account: what it holds, the start of its public ID, and the
 * ways out — signing out, or deleting the data.
 */
function SignedIn({
  account: held,
  copy,
  cubles,
  identity: { id },
}: WithAccountCopy & WithAccount & WithCubles & { identity: Identity }) {
  return (
    <Stack gap="sm">
      <Text size="xl" fw={700}>
        <Cubles sum={held.wallet.balance} label={cubles} />
      </Text>
      <Text size="xs" c="dimmed">
        {fillSlots(copy.id, { id: id.slice(0, SHOWN_ID) })}
      </Text>
      {!held.storable && (
        <Text size="sm" c="dimmed">
          {copy.unstorable}
        </Text>
      )}
      <Group justify="space-between">
        <Button
          variant="subtle"
          onClick={() => {
            forgetGoogle();
            logOut();
          }}
        >
          {copy.logOut}
        </Button>
        <Button variant="subtle" color="red" onClick={beginErase}>
          {copy.erase}
        </Button>
      </Group>
    </Stack>
  );
}

/** A step's words, its one button, and the way back out of it. */
function Stage({
  copy,
  children,
  action,
}: WithAccountCopy & { children: ReactNode; action?: ReactNode }) {
  return (
    <Stack gap="sm">
      <Text size="sm">{children}</Text>
      <Group justify="space-between">
        <Button variant="subtle" onClick={cancel}>
          {copy.cancel}
        </Button>
        {action}
      </Group>
    </Stack>
  );
}

/** What a step under way shows, in place of the account. */
function Stepped({
  step,
  copy,
}: WithAccountCopy & { step: Exclude<SignInStep, { at: 'idle' }> }) {
  switch (step.at) {
    case 'erasing': {
      return (
        <Stage {...{ copy }} action={<GoogleSignIn />}>
          {copy.eraseWhy}
        </Stage>
      );
    }
    case 'drive': {
      const erasing = step.intent === 'erase';
      return (
        <Stage
          {...{ copy }}
          action={
            <Button color={erasing ? 'red' : undefined} onClick={connectDrive}>
              {erasing ? copy.erase : copy.connectDrive}
            </Button>
          }
        >
          {erasing ? copy.eraseDrive : copy.drive}
        </Stage>
      );
    }
    case 'busy': {
      return <Text size="sm">{copy.busy}</Text>;
    }
    case 'refused': {
      return step.reason === 'banned' ? (
        <Stage {...{ copy }}>{copy.banned}</Stage>
      ) : (
        <Stage
          {...{ copy }}
          action={<Button onClick={startOver}>{copy.startOver}</Button>}
        >
          {copy.refused}
        </Stage>
      );
    }
    case 'erased': {
      return <Text size="sm">{copy.erased}</Text>;
    }
    case 'failed': {
      return (
        <Stage {...{ copy }}>
          {fillSlots(copy.failed, pick(step, 'message'))}
        </Stage>
      );
    }
    default: {
      return step satisfies never;
    }
  }
}

export function AccountDialog({
  opened,
  account: held,
  copy,
  cubles,
  onClose,
}: AccountDialogProps) {
  const { identity, pending, step } = held;
  const idle =
    identity === null ? (
      <>
        <Text size="sm">{copy.why}</Text>
        <GoogleSignIn />
      </>
    ) : (
      <SignedIn account={held} {...{ copy, cubles, identity }} />
    );
  return (
    <MantineProvider forceColorScheme="dark">
      <Modal
        {...{ opened }}
        onClose={() => {
          if (step.at === 'busy') return;
          cancel();
          onClose();
        }}
        title={identity === null ? copy.titleOut : copy.titleIn}
        closeButtonProps={{ 'aria-label': copy.close }}
        centered
      >
        <Stack gap="sm">
          {identity === null && pending > 0 && (
            <Text fw={700}>
              {fillSlots(copy.pending, { count: formatCubles(pending) })}
            </Text>
          )}
          {step.at === 'idle' ? idle : <Stepped {...{ step, copy }} />}
        </Stack>
      </Modal>
    </MantineProvider>
  );
}
