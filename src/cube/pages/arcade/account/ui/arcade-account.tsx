'use client';

import { pick } from '@/kernel/shared/lib/collections';
import type { Openable } from '@/kernel/shared/typings';

import { SCORE_PRICE } from '@/cube/shared/backend-protocol';
import { ACCOUNT_COPY, AccountDialog } from '@/cube/widgets/account-window';
import { useHeld, useTold } from '@/cube/widgets/session';

import COPY from '../config/messages/en.json';

const WORDED = {
  ...ACCOUNT_COPY,
  ...pick(COPY, 'titleOut'),
  why: COPY.why.replace('{price}', String(SCORE_PRICE)),
};

/** Loads the page afresh, at the game its address says. */
const startAnew = (): void => {
  globalThis.location.reload();
};

/** The account window as the arcade opens it. */
export function ArcadeAccount({ opened, onClose }: Openable) {
  return (
    <AccountDialog
      {...{ opened, onClose }}
      {...pick(COPY, 'cubles')}
      account={useHeld()}
      owned={useTold()}
      copy={WORDED}
      onLoggedOut={startAnew}
    />
  );
}
