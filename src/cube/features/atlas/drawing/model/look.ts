/** How the map lights what it knows: the paths through the rooms, or the rooms whole. */
export type Look = 'paths' | 'rooms';

/** Where this browser alone keeps the look: a player's Drive copy is read strictly, so a look since dropped would spoil it. */
const KEPT_UNDER = 'cube.mapLook';

let look: Look | null = null;
const listeners = new Set<() => void>();

function kept(): Look {
  try {
    return localStorage.getItem(KEPT_UNDER) === 'rooms' ? 'rooms' : 'paths';
  } catch (error) {
    reportError(error);
    return 'paths';
  }
}

/** The look chosen last, on this page or an earlier one. */
export const lookNow = (): Look => (look ??= kept());

/** Changes to the other look, and says which it is. */
export function turnLook(): Look {
  look = lookNow() === 'rooms' ? 'paths' : 'rooms';
  for (const listener of listeners) listener();
  localStorage.setItem(KEPT_UNDER, look);
  return look;
}

/** Tells `listener` of every change of the look, until what it returns is called. */
export function onLook(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
