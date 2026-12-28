/** What a browser keeps text in, `localStorage` as it is or a test's. */
export type Storing = Pick<
  Storage,
  'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'
>;

/** What is kept for each player of a browser. */
export type Forgetting = {
  /** Has all that is kept for public ID `player` gone from the browser. */
  forget: (player: string) => void;
};

/**
 * Has `act` done to the storage that `storageOf` answers with, or answers
 * `refused` where that throws: the browser gives none, it is full, or what it
 * holds cannot be read.
 */
export const storedIn =
  (storageOf: () => Storing) =>
  <Result>(act: (storage: Storing) => Result, refused: Result): Result => {
    try {
      return act(storageOf());
    } catch {
      return refused;
    }
  };
