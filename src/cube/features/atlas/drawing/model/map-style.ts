import { z } from 'zod';

/** How the map lights what it knows: the rooms whole, or the paths through them. */
const STYLES = ['rooms', 'paths'] as const;
export type MapStyle = (typeof STYLES)[number];

const DEFAULT: MapStyle = 'rooms';

/** What a player types to choose a style, or to go back to the default. */
const choiceSchema = z.enum([...STYLES, 'default']);

/** Where this browser alone keeps the style: a player's Drive copy is read strictly, so a style since dropped would spoil it. */
const KEPT_UNDER = 'cube.mapStyle';

let style: MapStyle | null = null;
const listeners = new Set<() => void>();

function kept(): MapStyle {
  try {
    const word = localStorage.getItem(KEPT_UNDER);
    return STYLES.find((one) => one === word) ?? DEFAULT;
  } catch (error) {
    reportError(error);
    return DEFAULT;
  }
}

/** The style chosen last, on this page or an earlier one. */
export const mapStyleNow = (): MapStyle => (style ??= kept());

/** Changes to the style a player typed in the console, or to the other one where they typed none; throws at a word that is no `CHOICE`. Returns the choice for the console to print. */
export function chooseMapStyle(
  to: unknown = mapStyleNow() === 'rooms' ? 'paths' : 'rooms',
) {
  const choice = choiceSchema.parse(to);
  style = choice === 'default' ? DEFAULT : choice;
  for (const listener of listeners) listener();
  if (choice === 'default') localStorage.removeItem(KEPT_UNDER);
  else localStorage.setItem(KEPT_UNDER, choice);
  return choice;
}

/** Tells `listener` of every change of the style, until what it returns is called. */
export function onMapStyle(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
