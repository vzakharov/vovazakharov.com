const nothing = (): void => {
  // Nothing comes of it.
};

/** A worker that does its work on the spot, by `answer`, and says nothing where that has none; null for one that never does. */
export function promptWorker(answer: ((ask: never) => unknown) | null): Worker {
  const target = new EventTarget();
  const postMessage = (ask: never): void => {
    if (answer === null) return;
    const data = answer(ask);
    if (data === undefined) return;
    target.dispatchEvent(Object.assign(new Event('message'), { data }));
  };
  return Object.assign(target, {
    postMessage,
    terminate: nothing,
    onmessage: null,
    onmessageerror: null,
    onerror: null,
  });
}
