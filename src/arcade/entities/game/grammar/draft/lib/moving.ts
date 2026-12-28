import type { Rolls } from '@/arcade/shared/rolls';

import { type KindId, YOU } from '../../../design';
import { bodyIn, type Change, type Draft, driven, hurts } from './draft';

/** Leaves `draft` with nothing for a further link to do. */
export function nothingMore(draft: Draft): void {
  draft.need = { need: 'nothing' };
}

export const isBody = (draft: Draft, { of }: Change): boolean =>
  bodyIn(draft, of) !== null;

/** Whether it is a body nobody has given anything to do yet. */
export const isIdle = (draft: Draft, { of }: Change): boolean =>
  draft.idle.has(of);

export const isMobile = (draft: Draft, { of }: Change): boolean => {
  const body = bodyIn(draft, of);
  return (body !== null && body.drive.do !== 'still') || draft.idle.has(of);
};

/** Has a body that nobody has told anything go about, as the dice say. */
export function setGoing(draft: Draft, kind: KindId, rolls: Rolls): void {
  if (!draft.idle.has(kind)) return;
  const way = rolls.weighed('way', [
    ['wander', 3],
    ['patrol', 2],
    ['flee', 3],
    ['still', 0.5],
  ] as const);
  if (way === 'flee') driven(draft, kind, { do: 'flee', whom: YOU, within: 5 });
  else driven(draft, kind, { do: way });
}

/** Something that hunts the player and ends them. */
export function setHunting(draft: Draft, kind: KindId): void {
  if (draft.idle.has(kind)) driven(draft, kind, { do: 'chase', whom: YOU });
  hurts(draft, kind);
}
