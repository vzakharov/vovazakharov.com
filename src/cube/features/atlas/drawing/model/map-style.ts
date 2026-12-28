/** How the map lights what it knows: the rooms whole, or the paths through them. */
export type MapStyle = 'rooms' | 'paths';

/** Where this browser alone keeps the style: a player's Drive copy is read strictly, so a style since dropped would spoil it. */
const KEPT_UNDER = 'cube.mapStyle';

let style: MapStyle | null = null;
const listeners = new Set<() => void>();

function kept(): MapStyle {
  try {
    return localStorage.getItem(KEPT_UNDER) === 'paths' ? 'paths' : 'rooms';
  } catch (error) {
    reportError(error);
    return 'rooms';
  }
}

/** The style chosen last, on this page or an earlier one. */
export const mapStyleNow = (): MapStyle => (style ??= kept());

/** Changes to the other style, and says which it is. */
export function turnMapStyle(): MapStyle {
  style = mapStyleNow() === 'rooms' ? 'paths' : 'rooms';
  for (const listener of listeners) listener();
  localStorage.setItem(KEPT_UNDER, style);
  return style;
}

/** Tells `listener` of every change of the style, until what it returns is called. */
export function onMapStyle(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
