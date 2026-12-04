/** A switch kept in this browser's `localStorage`, for its next visit. */
export type StoredSwitch = {
  /** The switch as last kept, or null where none was or storage is refused. */
  read: () => boolean | null;
  /** Keeps `on` where storage allows; refused, it holds for this visit alone. */
  store: (on: boolean) => void;
};

/** The word kept for each side of a switch. */
type SwitchWords = { on: string; off: string };

/** The switch kept under `key`, written as the word `words` gives each side. */
export function storedSwitch(key: string, words: SwitchWords): StoredSwitch {
  return {
    read: () => {
      try {
        const word = localStorage.getItem(key);
        if (word === words.on) return true;
        return word === words.off ? false : null;
      } catch {
        // Storage refused (a private window, blocked site data): as on a first visit.
        return null;
      }
    },
    store: (on) => {
      try {
        localStorage.setItem(key, on ? words.on : words.off);
      } catch {
        // Storage refused: the switch still holds for this visit.
      }
    },
  };
}
