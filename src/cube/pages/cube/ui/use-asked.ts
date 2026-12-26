import { useState } from 'react';

import type { Asked, Denial } from '@/cube/shared/backend-protocol';
import { world } from '@/cube/widgets/session';

import type COPY from '../config/messages/en.json';

/** How something asked of the world goes. */
export type Asking = {
  /** Whether the world has yet to answer. */
  asking: boolean;
  /** Why it was not done, in words; null when nothing says no. */
  refusal: string | null;
};

const NONE: Asking = { asking: false, refusal: null };

/** What a refusal is worded by, and the world's being out of reach. */
export type Denials = (typeof COPY)['denials'] & Record<Denial, string>;

export type WithDenials = { denials: Denials };

/** Asks things of the world, one at a time, and holds what came of the last until `forget`. */
export function useAsked(denials: Denials) {
  const [asked, setAsked] = useState(NONE);
  const settle = (refusal: string | null): void => {
    setAsked({ asking: false, refusal });
  };
  return {
    ...asked,
    /** Asks for `command`, and calls `done` where the world has done it. */
    ask: (command: Asked, done?: () => void): void => {
      setAsked({ asking: true, refusal: null });
      world.ask(command).then(
        (denied) => {
          settle(denied === null ? null : denials[denied]);
          if (denied === null) done?.();
        },
        () => {
          settle(denials.away);
        },
      );
    },
    forget: (): void => {
      setAsked(NONE);
    },
  };
}
