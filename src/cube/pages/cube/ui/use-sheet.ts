import { useCallback, useState } from 'react';

import type { Room } from '@/cube/entities/world';

/** The player's sheet of paper before them; it can be pinned in the restroom `pinIn` where that is not null. */
export type SheetOut = { pinIn: Room | null };

/** Whether the player's sheet of paper is before them, the body held still by `hold` while it is. */
export function useSheet(hold: (still: boolean) => void) {
  const [out, setOut] = useState<SheetOut | null>(null);
  const jot = useCallback(
    (pinIn: Room | null): void => {
      hold(true);
      setOut({ pinIn });
    },
    [hold],
  );
  const putAway = useCallback((): void => {
    hold(false);
    setOut(null);
  }, [hold]);
  return { out, jot, putAway };
}
