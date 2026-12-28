import type { Rolls } from '@/arcade/shared/rolls';

import type { Draft } from './draft';

/** Writes a part of a game into a draft, by dice of its own. */
export type Write = (draft: Draft, rolls: Rolls) => void;

/** What may be put into a game or not: whether it means anything as the draft stands, and the putting. */
export type Extra = { fits: (draft: Draft) => boolean; write: Write };

/** One link of the chain: whether it can answer a need as the draft stands, and its answer. */
export type Link<Asked> = {
  fits: (draft: Draft, asked: Asked) => boolean;
  write: (draft: Draft, asked: Asked, rolls: Rolls) => void;
};
