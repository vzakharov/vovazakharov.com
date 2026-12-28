/** The one alarm of an object's storage, which rings however long it slept. */
type AlarmClock = {
  setAlarm: (at: number) => Promise<void>;
  deleteAlarm: () => Promise<void>;
};

/** Sooner than this, a call waits on a timer, since an alarm set is a row written. */
const TIMED_MS = 10_000;
/** How long the beings may stand still where the object died with a timer set. */
const BACKSTOP_MS = 60_000;

/**
 * Makes the calls it is asked for, however long the object sleeps meanwhile: soon
 * by a timer, with an alarm behind it, and later by the alarm alone. `held` is
 * the alarm `storage` woke with.
 */
export function waker(
  storage: AlarmClock,
  held: number | null,
  onError: (error: unknown) => void,
) {
  let alarm = held;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const ring = (at: number | null): void => {
    if (at === alarm) return;
    alarm = at;
    (at === null ? storage.deleteAlarm() : storage.setAlarm(at)).catch(onError);
  };

  return {
    /** Has `call` run at `at`, null for never, in place of what was asked before. */
    wake: (at: number | null, call: () => void): void => {
      clearTimeout(timer);
      const now = Date.now();
      if (at === null || at - now >= TIMED_MS) {
        ring(at);
        return;
      }
      timer = setTimeout(
        () => {
          try {
            call();
          } catch (error) {
            onError(error);
          }
        },
        Math.max(0, at - now),
      );
      const stands =
        alarm !== null && alarm >= now + TIMED_MS && alarm <= now + BACKSTOP_MS;
      if (!stands) ring(now + BACKSTOP_MS);
    },
    /** To be told that the alarm rang, which the storage then holds no more. */
    rang: (): void => {
      alarm = null;
    },
  };
}
