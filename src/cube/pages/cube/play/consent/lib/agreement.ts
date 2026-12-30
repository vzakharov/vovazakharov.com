import { type Forgetting, storedIn, type Storing } from '../../../start';

/** Where the licence that public ID `player` has agreed to for good is kept. */
const keyOf = (player: string): string => `cube.agreed/${player}`;

export type Agreement = Forgetting & {
  /** Whether the player gives away whatever they pin without being asked. */
  holds: () => boolean;
  /** Has them asked no more. */
  agree: () => void;
};

/**
 * Whether the player has agreed to give away under `licence` every drawing they
 * are yet to pin, kept in the browser's storage, which `storageOf` answers with,
 * filed under the public ID that `playerOf` does. An agreement to another
 * licence is none, and where nothing can be kept they are asked every time.
 */
export function openAgreement(
  licence: string,
  storageOf: () => Storing,
  playerOf: () => string | null,
): Agreement {
  const stored = storedIn(storageOf);
  return {
    holds: () => {
      const player = playerOf();
      return (
        player !== null &&
        stored((storage) => storage.getItem(keyOf(player)) === licence, false)
      );
    },
    agree: () => {
      const player = playerOf();
      if (player === null) return;
      stored((storage) => {
        storage.setItem(keyOf(player), licence);
      }, undefined);
    },
    forget: (player) => {
      stored((storage) => {
        storage.removeItem(keyOf(player));
      }, undefined);
    },
  };
}
