import { useState } from 'react';

import type { Cubon } from '@/cube/shared/backend-protocol';
import { world } from '@/cube/widgets/session';

import type { Refusal } from '../../../matches';
import { cubonLink } from '../../../start';

/** How the sharing of a cubon goes: its link on the clipboard, or, where the browser lets nobody put it there, to be `shown`. */
type Sharing =
  | { at: 'idle' | 'asking' | 'copied' }
  | { at: 'shown'; link: string }
  | { at: 'refused'; why: Refusal };

const landed = async (write: () => Promise<void>): Promise<boolean> =>
  write().then(
    () => true,
    // The link is shown instead, to be copied by hand.
    () => false,
  );

const TEXT = 'text/plain';

/** Has a link to `cubon` made and copied; called within a click, which is when a browser lets a page copy. */
async function shared(cubon: Cubon): Promise<Sharing> {
  const answering = world.share(cubon);
  const linking = answering.then(({ claim }) =>
    claim === undefined ? null : cubonLink(claim, globalThis.location),
  );
  const made = linking.then((link) => {
    // Leaves what is on the clipboard there.
    if (link === null) throw new Error('There is no link to copy');
    return new Blob([link], { type: TEXT });
  });
  // Written before there is a link to write: Safari takes no write once the click is over.
  const writing = landed(async () =>
    navigator.clipboard.write([new ClipboardItem({ [TEXT]: made })]),
  );
  const link = await linking;
  if (link === null) {
    const { denied = 'no-cubon' } = await answering;
    return { at: 'refused', why: denied };
  }
  const isCopied =
    (await writing) ||
    (await landed(async () => navigator.clipboard.writeText(link)));
  return isCopied ? { at: 'copied' } : { at: 'shown', link };
}

const IDLE: Sharing = { at: 'idle' };

/** Shares `cubon` when asked to, and tells how that goes until it is to be forgotten. */
export function useShare(cubon: Cubon) {
  const [sharing, setSharing] = useState(IDLE);
  const share = (): void => {
    setSharing({ at: 'asking' });
    shared(cubon).then(setSharing, () => {
      setSharing({ at: 'refused', why: 'away' });
    });
  };
  const forget = (): void => {
    setSharing(IDLE);
  };
  return { sharing, share, forget };
}
