/** What a page does without until it has come: a part of its code, for one. */
export type Later<T> = {
  /**
   * It, or null while it has yet to come. The first look sends for it; a
   * failure is reported, and it is sent for again only after a while.
   */
  now: () => T | null;
  /** It once it has come, sent for now if nobody has; rejects where that fails. */
  here: () => Promise<T>;
};

/** Milliseconds from one failure to the next try: a look may be a frame's. */
const AGAIN = 5000;

/** What `fetch` brings, asked for once, and again only where it failed. */
export function later<T extends object>(fetch: () => Promise<T>): Later<T> {
  let got: T | null = null;
  let coming: Promise<T> | null = null;
  let failedAt = -Infinity;

  const send = async (): Promise<T> => {
    try {
      got = await fetch();
      return got;
    } catch (error) {
      failedAt = performance.now();
      throw error;
    } finally {
      coming = null;
    }
  };
  const here = async (): Promise<T> => got ?? (coming ??= send());

  return {
    now: () => {
      const isDue = performance.now() - failedAt >= AGAIN;
      if (got === null && coming === null && isDue) here().catch(reportError);
      return got;
    },
    here,
  };
}
