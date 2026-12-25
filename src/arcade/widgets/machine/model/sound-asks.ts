import type { WithText } from '@/kernel/shared/typings';

import type { Composed } from '@/arcade/features/sound';

/** Which act's sound is asked for: the `nth` of the sentence `text`, in the order of `everyAct`, which calls itself `name`. */
export type Sounded = WithText & { nth: number; name: string };

/** A sound somebody wants, made at `rate`: an act's score, or a call of its by its number. */
export type Commission = { of: Sounded; rate: number; wants: 'score' | number };

/** What the page asks the composer, who works beside it so that no frame waits for a tune. */
export type SoundAsk = Commission & { ask: number };

/** What has been composed, by the ask it answers. */
export type Composition = { answers: number } & (
  | { score: ReturnType<Composed['score']> }
  | { call: ReturnType<Composed['call']> }
  | { failed: string }
);
