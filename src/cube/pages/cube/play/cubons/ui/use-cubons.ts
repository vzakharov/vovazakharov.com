import { useCallback, useEffect, useEffectEvent, useState } from 'react';

import type { Cubon } from '@/cube/shared/backend-protocol';
import { useKeyPress } from '@/cube/shared/lib/key-press';
import { roomAt } from '@/cube/entities/world';
import { useTold, world } from '@/cube/widgets/session';

import { inStall, type Start } from '../../../start';
import type { WithFree, WithSignIn } from '../../reach';
import {
  type CubonHeld,
  type CubonSaid,
  type CubonTelling,
  useClaim,
} from '../../ticket';
import { cubonsUntold } from '../lib/kept-cubons';
import { unshared } from '../lib/unshared';
import { keptCubons, useKeptCubons } from './use-kept-cubons';
import { useTaken } from './use-taken';

/** The key that brings a cubon out and puts it away, by the letter it types and by position. */
export const CUBON_KEY = 'C';
const KEY = `Key${CUBON_KEY}`;

const NONE: readonly Cubon[] = [];

/** The walk a cubon is brought out over. */
export type OverWalk = WithFree & {
  /** Has the walk go on from `start`. */
  goOn: (start: Start) => void;
  isIndoors: boolean;
};

type Around = OverWalk &
  WithSignIn & {
    /** Holds the body still while a cubon is out, or lets it go. */
    hold: (still: boolean) => void;
    /** Hears that whoever was asked to sign in has, and has what they did it for. */
    signedIn: () => void;
  };

/** Notes that this page's player has been told of all the cubons they have. */
function tellAll(): void {
  const { purse } = world.told();
  if (purse !== null) keptCubons.tell(purse.cubons);
}

/**
 * The player's cubons: the one in their hands, `held`, the `line` there is to
 * say of them, and the one a link has brought. `CUBON_KEY` brings one out
 * wherever they stand, the newest of those they have not shared, unless
 * something else holds the body.
 */
export function useCubons({
  hold,
  goOn,
  isFree,
  isIndoors,
  signIn,
  signedIn,
}: Around) {
  const told = useTold();
  const { purse, isCaughtUp } = told;
  /** The first of those somebody has taken that there is to tell of. */
  const [gone = null] = told.taken;
  const cubons = purse?.cubons ?? NONE;
  const own = unshared(cubons);
  const kept = useKeptCubons();
  /** None till the world has said what they have, or with nobody signed in. */
  const sent = isCaughtUp ? cubonsUntold(own, kept) : NONE;
  /** The ID of the one that is out, and of one to be out once the player is free to hold it. */
  const [shown, setShown] = useState<string | null>(null);
  const [due, setDue] = useState<string | null>(null);
  const out = cubons.find(({ id }) => id === shown) ?? null;
  const {
    isOffered,
    why,
    told: claimTold,
  } = useClaim((cubon) => {
    signedIn();
    setDue(cubon);
  });
  const { why: lost, told: takenTold, follow } = useTaken(gone, goOn);
  // Taken by whoever it was shared with, or redeemed: there is nothing to hold.
  if (shown !== null && out === null) setShown(null);
  if (due !== null && isFree && cubons.some(({ id }) => id === due)) {
    setDue(null);
    setShown(due);
  }

  const isOut = out !== null;
  const taken = useEffectEvent(tellAll);
  useEffect(() => {
    if (!isOut) return;
    hold(true);
    taken();
    return () => {
      hold(false);
    };
  }, [isOut, hold]);

  const open = useCallback(({ id }: Cubon): void => {
    setShown(id);
  }, []);
  const close = useCallback((): void => {
    setShown(null);
  }, []);
  const newest = sent.at(-1) ?? own.at(-1);
  const press = useCallback((): void => {
    if (isOut) close();
    else if (isFree && newest !== undefined) open(newest);
  }, [isOut, close, isFree, newest, open]);
  useKeyPress(KEY, press);

  /** Takes the player to the wall their cubon, now a sheet of paper, is good at. */
  const onRedeemed = ({ id }: Cubon): void => {
    close();
    tellAll();
    const sheet = world.told().purse?.sheets.find(({ cubon }) => cubon === id);
    if (sheet === undefined)
      throw new Error('The cubon was redeemed for nothing');
    if (world.standsAt()?.room !== sheet.room)
      goOn(inStall(roomAt(sheet.room)));
  };

  const said = ((): CubonSaid | null => {
    // Said wherever they are: a link that gets them nothing leaves whoever is new here on the shore.
    if (why !== null) return { says: 'refused', why };
    if (!isIndoors) return null;
    if (isOffered) return { says: 'offered' };
    if (lost !== null) return { says: 'refused', why: lost };
    if (!isCaughtUp || due !== null) return null;
    if (sent.length > 0) return { says: 'sent', count: sent.length };
    if (gone === null) return null;
    const { cubon, isRedeemed } = gone;
    return { says: isRedeemed ? 'redeemed' : 'taken', cubon };
  })();
  const onShown = ((): (() => void) => {
    if (said?.says === 'sent') return tellAll;
    return why === null && !isOffered ? takenTold : claimTold;
  })();
  const onClick = (): void => {
    if (said?.says === 'sent') press();
    else if (isFree) {
      if (isOffered) signIn();
      else follow();
    }
  };
  const line: CubonTelling | null = said && { said, onClick, onShown };
  const held: CubonHeld | null = out && {
    cubon: out,
    onRedeemed,
    onClose: close,
  };

  return { held, line, isOffered, open, close };
}
