import { useEffect, useEffectEvent, useState } from 'react';

import { claimIn } from '@/cube/shared/backend-protocol';
import { useTold, world } from '@/cube/widgets/session';

import type { Refusal } from '../../../matches';
import { claimInFragment, isClaimable, storedIn } from '../../../start';

/** Where a tab keeps the claim its link brought, for signing in to load the page anew. */
const KEPT_AS = 'cube.claim';

const stored = storedIn(() => sessionStorage);

const linkedNow = (): string | null =>
  claimInFragment(globalThis.location.hash.slice(1));

function keep(claim: string | null): void {
  stored((storage) => {
    if (claim === null) storage.removeItem(KEPT_AS);
    else storage.setItem(KEPT_AS, claim);
  }, undefined);
}

const claimNow = (): string | null =>
  linkedNow() ?? stored((storage) => storage.getItem(KEPT_AS), null);

/** Why a link got nobody a cubon: by the world's word, or for being no whole link. */
export type Unclaimed = Refusal | 'dead';

/** A claim on a cubon, and what came of it. */
type Claiming = {
  claim: string | null;
  /** Whether somebody not signed in is being told that they only have to be. */
  isOffered: boolean;
  why: Unclaimed | null;
};

/**
 * The claim on a cubon that the link opened here carries. Whoever is signed in
 * has it made at once, `onClaimed` hearing the cubon's ID, and whoever is not
 * once they are, unless it is no good by then; `told` hears that what there was
 * to say of it has been said.
 */
export function useClaim(onClaimed: (cubon: string) => void) {
  const { player, isCaughtUp } = useTold();
  const [claiming, setClaiming] = useState<Claiming>(() => ({
    claim: claimNow(),
    isOffered: false,
    why: null,
  }));
  const { claim, isOffered, why } = claiming;

  const settle = useEffectEvent((next: Unclaimed | null): void => {
    keep(null);
    setClaiming({ claim: null, isOffered: false, why: next });
  });
  const claimed = useEffectEvent(onClaimed);

  useEffect(() => {
    const follow = (): void => {
      const linked = linkedNow();
      if (linked !== null)
        setClaiming({ claim: linked, isOffered: false, why: null });
    };
    globalThis.addEventListener('hashchange', follow);
    return () => {
      globalThis.removeEventListener('hashchange', follow);
    };
  }, []);

  useEffect(() => {
    if (claim === null) return;
    keep(claim);
    const cubon = claimIn(claim);
    let isCurrent = true;
    const answered = async (): Promise<void> => {
      if (cubon === null) {
        settle('dead');
      } else if (player === null) {
        const isGood = await isClaimable(claim);
        if (!isCurrent) return;
        if (isGood) setClaiming({ claim, isOffered: true, why: null });
        else settle('claimed');
      } else if (isCaughtUp) {
        const denied = await world.ask({ do: 'claim', claim });
        settle(denied);
        if (denied === null) claimed(cubon.id);
      }
    };
    answered().catch(() => {
      settle('away');
    });
    return () => {
      isCurrent = false;
    };
  }, [claim, player, isCaughtUp]);

  return {
    isOffered: isOffered && player === null,
    why,
    told: (): void => {
      setClaiming((was) => ({ ...was, isOffered: false, why: null }));
    },
  };
}
