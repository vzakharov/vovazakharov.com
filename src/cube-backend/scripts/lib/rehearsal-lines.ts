/** The lines over the walk that lead somewhere, as a rehearsal reads and follows them, and where that leaves its player. */
import path from 'node:path';
import { z } from 'zod';

import { decodeAddress, planted, roomKey } from '@/cube/entities/world';

import { isSo, once } from './rehearsal-cues';
import { newsOf } from './rehearsal-heard';
import type { PlayerPage } from './rehearsal-page';
import type { Clocked } from './rehearsal-rig';

/** The key of the room `page`'s address is of, null while it has none. */
export async function addressOf(page: PlayerPage): Promise<string | null> {
  const hash = await page.evaluate('location.hash', z.string());
  const address = await decodeAddress(planted, hash.slice(1));
  return address && roomKey(address.at);
}

/** Clicks the line of `page`'s that says `words`. */
export const pressed = async (
  page: PlayerPage,
  words: string,
): Promise<unknown> =>
  page.evaluate(
    `[...document.querySelectorAll('button')].find(({ textContent }) => textContent.includes(${JSON.stringify(words)})).click()`,
    z.unknown(),
  );

/** Resolves once `page` says `line`, which goes by itself, and keeps it up till the page is next shot. */
export const passes = async (page: PlayerPage, line: string): Promise<void> =>
  once(
    async () =>
      isSo(
        page,
        `(() => {
          if (!document.body.innerText.includes(${JSON.stringify(line)})) return false;
          for (const told of document.getAnimations()) {
            told.pause();
            told.currentTime = 3000;
          }
          return true;
        })()`,
      ),
    `Nothing said “${line}”`,
  );

/** Shoots what a page shows, `draws` frames on, into `frames`; what `passes` kept up goes by from then. */
export const shootingInto =
  (frames: string, draws: number) =>
  async (what: string, by: PlayerPage): Promise<void> => {
    await by.drawn(draws);
    await by.shoot(path.join(frames, `${what}.jpg`));
    await by.evaluate(
      'for (const told of document.getAnimations()) told.play();',
      z.unknown(),
    );
  };

/**
 * Has `act` take `page` somewhere, and resolves once the world wants a tax for
 * it, waived or not, they have `arrived`, and the page has drawn where they
 * are. The tag is up for so long by the world's clock, which stands from the
 * moment it is: a slow machine would see it go before anything else was done.
 */
export async function taxed(
  { hurry, worldNow }: Clocked,
  page: PlayerPage,
  isWaived: boolean,
  act: () => Promise<unknown>,
  arrived?: () => Promise<unknown>,
): Promise<void> {
  await act();
  await once(
    async () => {
      const owed = (await newsOf(page, 'owed')).at(-1)?.owed ?? null;
      return owed !== null && (owed.isWaived ?? false) === isWaived;
    },
    `No tax was ${isWaived ? 'waived' : 'owed'}`,
  );
  await hurry(worldNow(), 0);
  await arrived?.();
  await page.shown();
}
