'use client';

import '@/cube/shared/dialog-sheets';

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

import { shownId } from '@/cube/shared/backend-protocol';
import {
  Cubles,
  type CublesDialog,
  type WithCubles,
} from '@/cube/entities/cuble';
import { type Identity, shownId } from '@/cube/entities/player';
import {
  beginErase,
  cancel,
  confirmErase,
  type Held,
  logOut,
  signIn,
  type SignInStep,
  startOver,
} from '@/cube/features/account';
import type { Owned } from '@/cube/features/link';

<<<<<<< HEAD:src/cube/widgets/account-window/ui/account-dialog.tsx
import type { AccountCopy } from '../config/account-copy';
import { formatDay } from '../lib/format-day';
=======
import type COPY from '../config/messages/en.json';
import { formatDay } from '../lib/figures';
import { Cubles, type CublesDialog, type WithCubles } from './cubles-mark';
>>>>>>> origin/main:src/cube/pages/cube/ui/account-dialog.tsx
import { GoogleButton } from './google-button';

type WithAccountCopy = { copy: AccountCopy };

/** Who is playing, as the account feature tells it, and what they own. */
type WithAccount = {
  account: Held;
  owned: Owned;
  /** Hears that they have signed out. */
  onLoggedOut: () => void;
};

type AccountDialogProps = CublesDialog & WithAccountCopy & WithAccount;

/**
<<<<<<< HEAD:src/cube/widgets/account-window/ui/account-dialog.tsx
=======
 * Signs out and then loads the page afresh at its start menu, whatever address
 * started the walk: the walk is left with the player who took it.
 */
const logOutToMenu = (): void => {
  logOut()
    .finally(() => {
      location.assign(location.pathname);
    })
    .catch(reportError);
};

/** Where the player's Drive is behind this browser, what that means and the way out of it. */
function DriveBehind({ account, copy }: WithAccountCopy & WithAccount) {
  switch (account.drive) {
    case 'kept': {
      return null;
    }
    case 'late': {
      return (
        <Text size="sm" c="dimmed">
          {copy.driveLate}
        </Text>
      );
    }
    case 'shut': {
      return (
        <>
          <Text size="sm">{copy.driveShut}</Text>
          <GoogleButton label={copy.google} onClick={signIn} />
        </>
      );
    }
    default: {
      return account.drive satisfies never;
    }
  }
}

/**
>>>>>>> origin/main:src/cube/pages/cube/ui/account-dialog.tsx
 * A signed-in account: what it holds, once the world has said, the name its
 * public ID is shown by, and the ways out — signing out, or deleting the data.
 */
function SignedIn({
  account: held,
  copy,
  cubles,
  identity: { id },
  owned: { purse, giftsFrom },
  onLoggedOut,
}: WithAccountCopy & WithAccount & WithCubles & { identity: Identity }) {
  return (
    <Stack gap="sm">
      {purse !== null && (
        <Text size="xl" fw={700}>
          <Cubles sum={purse.balance} label={cubles} />
        </Text>
      )}
      {giftsFrom !== null && (
        <Text size="sm" c="dimmed">
          {fillSlots(copy.giftsFrom, { date: formatDay(giftsFrom) })}
        </Text>
      )}
      <Text size="xs" c="dimmed">
        {fillSlots(copy.id, { id: shownId(id) })}
      </Text>
      {!held.storable && (
        <Text size="sm" c="dimmed">
          {copy.unstorable}
        </Text>
      )}
      <DriveBehind account={held} {...{ copy }} />
      <Group justify="space-between">
        <Button
          variant="subtle"
          onClick={() => {
            logOut();
            onLoggedOut();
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
  const erasing = <GoogleButton label={copy.google} onClick={confirmErase} />;
  switch (step.at) {
    case 'erasing': {
      return (
        <Stage {...{ copy }} action={erasing}>
          {copy.eraseWhy}
        </Stage>
      );
    }
    case 'mismatched': {
      return (
        <Stage {...{ copy }} action={erasing}>
          {copy.mismatched}
        </Stage>
      );
    }
    case 'google': {
      return <Stage {...{ copy }}>{copy.waiting}</Stage>;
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
        <Stage {...{ copy }} action={step.intent === 'erase' && erasing}>
          {fillSlots(copy.failed, pick(step, 'message'))}
        </Stage>
      );
    }
    default: {
      return step satisfies never;
    }
  }
}

/** The account window: signing in, what a signed-in account holds, and the ways out of it. */
export function AccountDialog({
  opened,
  account: held,
  copy,
  cubles,
  owned,
  onClose,
  onLoggedOut,
}: AccountDialogProps) {
  const { identity, step } = held;
  const idle =
    identity === null ? (
      <>
        <Text size="sm">{copy.why}</Text>
        <GoogleButton label={copy.google} onClick={signIn} />
      </>
    ) : (
      <SignedIn
        account={held}
        {...{ copy, cubles, identity, owned, onLoggedOut }}
      />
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
        // A step's outcome is for the player to see, so only a button leaves it.
        closeOnClickOutside={step.at === 'idle'}
        closeOnEscape={step.at === 'idle'}
        title={identity === null ? copy.titleOut : copy.titleIn}
        closeButtonProps={{ 'aria-label': copy.close }}
        centered
      >
        <Stack gap="sm">
          {step.at === 'idle' ? idle : <Stepped {...{ step, copy }} />}
        </Stack>
      </Modal>
    </MantineProvider>
  );
}
