/**
 * What of a room to open is reckoned with `crypto.subtle`: on the page, since a
 * worker made of a blob has none where the frame is of an opaque origin.
 */
import {
  decodeAddress,
  encodeAddress,
  holesOf,
  planted,
  priceOf,
  purchaseOf,
  roomKey,
} from '@/cube/entities/world';

import type { Fit } from './search';

/** A room to open: its address, and what taking its find and burning come to together. */
export type Found = Fit & { address: string; cubles: number };

/** The first of `fits` with no hole in its floor, as a room to open. */
export async function openable(fits: readonly Fit[]): Promise<Found | null> {
  const holeOf = await holesOf(
    planted,
    fits.map(({ room }) => room),
  );
  const best = fits.find(({ room }) => holeOf(room) === null);
  if (best === undefined) return null;
  const { stance, room, matches } = best;
  return {
    ...best,
    address: await encodeAddress(planted, {
      hatch: null,
      fell: 1,
      at: stance,
    }),
    cubles:
      priceOf(...purchaseOf(best, matches)) + priceOf('mannequin', room.n),
  };
}

/** The keys of the rooms `addresses` lead to, whichever still lead anywhere. */
export async function roomsAt(addresses: readonly string[]): Promise<string[]> {
  const places = await Promise.all(
    addresses.map(async (address) => decodeAddress(planted, address)),
  );
  return places.filter((place) => place !== null).map(({ at }) => roomKey(at));
}
