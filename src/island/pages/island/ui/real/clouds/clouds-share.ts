import { z } from 'zod';

import { installGlobal } from '@/kernel/shared/lib/console';
import type { CanDispose } from '@/kernel/shared/typings';

import { SHARES } from '@/gpu/shared/temporal';

import { PLAY_QUERY } from '@/island/shared/play';

/** The shares the clouds may march at: 1 marches the half frame whole. */
const CLOUD_SHARES = [1, ...SHARES] as const;

export type CloudShare = (typeof CLOUD_SHARES)[number];

const shareSchema = z.coerce.number().pipe(z.literal(CLOUD_SHARES));

/**
 * The share the live page marches at unless its URL asks for another: a
 * sixteenth of the rays a frame, the rest carried over; `?clouds=1` marches
 * them whole.
 */
const LIVE_SHARE: CloudShare = 4;

/** The query parameter that sets the share: `/island?clouds=4`. */
const SHARE_QUERY = 'clouds';

/** The global the share's console is put on the page as. */
const CONSOLE_NAME = '__clouds';

/** `asked` as a share; a bad value throws with the schema's words. */
const shareOf = (asked: unknown): CloudShare => {
  const result = shareSchema.safeParse(asked);
  if (!result.success) {
    throw new Error(
      `clouds share ${String(asked)}: ${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
};

/**
 * The share a page at `search` starts at: the URL's `?clouds=`; else whole
 * under play, so every frame a shoot takes stays comparable with the ones
 * before it, and `LIVE_SHARE` on the live page.
 */
export function startingShare(search: string): CloudShare {
  const params = new URLSearchParams(search);
  const asked = params.get(SHARE_QUERY);
  if (asked !== null) return shareOf(asked);
  return params.has(PLAY_QUERY) ? 1 : LIVE_SHARE;
}

/**
 * The share the clouds march at on the page whose global scope is `scope`,
 * read off their console; none while no clouds layer has one up.
 */
export function shareInForce(scope: object): CloudShare | null {
  const installed: unknown = Reflect.get(scope, CONSOLE_NAME);
  if (typeof installed !== 'object' || installed === null) return null;
  return shareOf(Reflect.get(installed, 'share'));
}

/** The share the next frame marches at. */
export type CloudsShare = CanDispose & { readonly share: () => CloudShare };

/**
 * The share, starting where the page's URL says and set from the browser's
 * console as `__clouds.setShare(n)` for as long as it lives.
 */
export function cloudsShare(search: string): CloudsShare {
  let share = startingShare(search);
  const installed = installGlobal(CONSOLE_NAME, {
    setShare: (asked: unknown): CloudShare => {
      share = shareOf(asked);
      return share;
    },
    get share() {
      return share;
    },
  });
  return { ...installed, share: () => share };
}
