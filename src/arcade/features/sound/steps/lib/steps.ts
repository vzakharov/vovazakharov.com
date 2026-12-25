/** Work done a little at a time, for no frame to have much of it: it yields wherever it may be left. */
export type Stepped<T> = Generator<undefined, T>;

/** What `work` comes to, all that is left of it done at once. */
export function finished<T>(work: Stepped<T>): T {
  let step = work.next();
  while (step.done !== true) step = work.next();
  return step.value;
}

/** `work` for whoever asks, done once between them: each goes on from where it was left. */
export function once<T>(work: Stepped<T>): () => Stepped<T> {
  let done: IteratorReturnResult<T> | null = null;
  return function* () {
    while (done === null) {
      const step = work.next();
      if (step.done === true) done = step;
      else yield;
    }
    return done.value;
  };
}
