import { useEffect, useState } from 'react';

import {
  useHeld,
  useTold,
  useWorldTended,
  world,
} from '@/cube/widgets/session';

import { isScripted } from '../../../start';

/** How long the world is given to welcome a player, in milliseconds. */
const WITHIN = 4000;

/** What the page has yet to hear of from the world. */
type Awaited = {
  /** Whether the player died while away, on a page just opened: nothing else is shown before that death. */
  awaitsDeath: boolean;
  /** Where the player left, for a walk to go on from. */
  awaitsPlace: boolean;
};

/**
 * What the page waits for the world's welcome to tell, from the moment a
 * player is signed in and for `WITHIN` of it at most. `onDeath` hears of a
 * death, then or later. The world stays in reach until a walk is there to keep
 * it so, `isWalking`: the menu before one shows what the player owns.
 */
export function useWelcome(onDeath: () => void, isWalking: boolean): Awaited {
  const { identity } = useHeld();
  const { player } = useTold();
  const id = identity?.id ?? null;
  /** Whom the world has had its while to welcome; undefined on a page just opened. */
  const [waited, setWaited] = useState<string | null | undefined>();
  const isKnown = id !== null && !isScripted();
  // Till the welcome, just before which a death is told: hanging up between them would lose it.
  const awaitsPlace = isKnown && player === null && waited !== id;
  const awaitsDeath = awaitsPlace && waited === undefined;
  useWorldTended(isKnown && (awaitsDeath || !isWalking));

  useEffect(() => {
    const timer = setTimeout(() => {
      setWaited(id);
    }, WITHIN);
    return () => {
      clearTimeout(timer);
    };
  }, [id]);

  useEffect(
    () =>
      world.onChange(() => {
        if (world.death() !== null) onDeath();
      }),
    [onDeath],
  );

  return { awaitsDeath, awaitsPlace };
}
