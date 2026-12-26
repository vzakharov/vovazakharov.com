import type { SampleRated, Titled, WithText } from '@/kernel/shared/typings';

import type { Composed } from '@/arcade/features/sound';

/** Which act's sound is asked for: number `act` of the sentence `text`, in the order of `everyAct`, which calls itself `title`. */
export type Sounded = WithText & Titled & { act: number };

/** A sound somebody wants, an act's score, or a call of its by its number. */
export type Commission = SampleRated & { of: Sounded; wants: 'score' | number };

/** What the page asks the composer, who works beside it so that no frame waits for a tune. */
export type SoundAsk = Commission & { ask: number };

/** What has been composed, by the ask it answers. */
export type Composition = { answers: number } & (
  | { score: ReturnType<Composed['score']> }
  | { call: ReturnType<Composed['call']> }
  | { failed: string }
);
