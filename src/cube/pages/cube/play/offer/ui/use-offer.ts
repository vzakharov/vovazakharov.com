import { useCallback, useState } from 'react';

import {
  isSold,
  isViewers,
  type Lots,
  roomKey,
  type Signed,
} from '@/cube/entities/world';

import type { Denials } from '../../../sale';
import { usePurchase } from './use-purchase';

/** `offer` as it now stands: its room may have been sold while it is open. */
function standing(offer: Signed, lots: Lots): Signed {
  const key = roomKey(offer.room);
  if (!lots.sold.has(key) || isSold(offer.sign.kind)) return offer;
  const kind = isViewers(lots, key) ? 'yours' : 'theirs';
  return { ...offer, sign: { ...offer.sign, kind } };
}

/**
 * The offer of a sign pressed, open over the walk, whose body `hold` keeps
 * still meanwhile: `open`, and the `sale` its dialog shows, no room on it while
 * none is open.
 */
export function useOffer(
  lots: Lots,
  denials: Denials,
  hold: (still: boolean) => void,
) {
  const [pressed, setPressed] = useState<Signed | null>(null);
  const { buy, forget, ...purchase } = usePurchase(denials);
  const open = useCallback(
    (signed: Signed): void => {
      hold(true);
      setPressed(signed);
    },
    [hold],
  );
  const sale = {
    ...purchase,
    offer: pressed === null ? null : standing(pressed, lots),
    onBuy: (): void => {
      if (pressed !== null) buy(pressed);
    },
    onClose: (): void => {
      hold(false);
      setPressed(null);
      forget();
    },
  };
  return { open, sale };
}
