import { pick } from '@/kernel/shared/lib/collections';

import { useTold } from '@/cube/widgets/session';

import type { WithDenials } from '../../../sale';
import { type OverWalk, useCubons } from '../../cubons';
import { useOffer } from '../../offer';
import { useInventory } from '../../reach';
import { useSheet } from '../../sheets';
import { useNotice } from '../../waking';
import { useAccount } from './use-account';
import type { useHold } from './use-hold';

type WindowsProps = ReturnType<typeof useHold> & WithDenials & OverWalk;

/**
 * Everything the player opens over the walk: a sheet of paper or a cubon in
 * the hands, what they carry, their account, a room's offer, the question of
 * pushes. One is open at a time, and holds the body still; `putAway` shuts it.
 */
export function useWindows({
  hold,
  isHeld,
  denials,
  isFree,
  isIndoors,
  goOn,
}: WindowsProps) {
  const paper = useSheet(hold, isHeld);
  const inventory = useInventory(hold, isHeld);
  const account = useAccount(hold);
  const { identity, step } = account.held;
  const viewer = identity?.id ?? null;
  const { altered } = useTold();
  const { open: openOffer, sale } = useOffer(
    { ...pick(altered, 'sold'), viewer },
    denials,
    hold,
  );
  /** Whether neither an offer nor the inventory is over the walk. */
  const isUncovered = sale.offer === null && !inventory.opened;
  const isAccountOpen = account.opened || step.at !== 'idle';
  const isSheetOut = paper.out !== null;
  const isClear = isFree && isUncovered && !isAccountOpen && !isSheetOut;
  const cubons = useCubons({
    hold,
    goOn,
    isIndoors,
    isFree: isClear,
    signIn: account.open,
    signedIn: account.close,
  });

  /** Whether the hands have paper in them, which is seen over all that is told. */
  const isPaperOut = isSheetOut || cubons.held !== null;
  const { notice, close: closeNotice } = useNotice({
    hold,
    isFree: isClear && !isPaperOut,
    ...pick(paper, 'pins'),
  });

  const putAway = (): void => {
    sale.onClose();
    account.close();
    inventory.close();
    paper.shown.onClose();
    cubons.close();
    closeNotice();
  };

  return {
    paper,
    inventory,
    openAccount: account.open,
    accountDialog: {
      opened: isAccountOpen,
      account: account.held,
      onClose: account.close,
    },
    viewer,
    openOffer,
    sale: {
      ...sale,
      onSignIn: (): void => {
        sale.onClose();
        account.open();
      },
    },
    isUncovered,
    isPaperOut,
    /** Whether nothing at all is open. */
    isBare: isUncovered && !isAccountOpen && !isPaperOut && notice === null,
    cubons,
    notice,
    putAway,
  };
}
