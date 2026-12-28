/** Where an address leads: to a machine in the row by its number, or to a game by its sentence. */
export type Place = { nth: number } | { text: string };

/** The number of the last machine anybody walks to. */
export const FARTHEST = 999_999_999;

/**
 * What follows the `#` of an address that leads to `place`: a sentence with
 * dashes in it for spaces, points and all but the brackets. A number that came
 * right after a heat would read as its decimals, so it goes first.
 */
export const addressOf = (place: Place): string =>
  'nth' in place
    ? String(place.nth)
    : place.text
        .replace(/^(.* heat [\d.]+) (#\d+)$/, '$2 $1')
        .replace('#', '')
        .replaceAll(/ ?([()]) ?/g, '$1')
        .replaceAll(/[ .]/g, '-');

/** The number of a machine, as typed; null where there is no such machine. */
export function nthFrom(typed: string): number | null {
  const nth = Number(typed.replaceAll(/\D/g, ''));
  return nth >= 1 && nth <= FARTHEST ? nth : null;
}

/** Where `hash` leads, with its `#` or without; null where it says nothing. */
export function placeAt(hash: string): Place | null {
  let said: string;
  try {
    said = decodeURIComponent(hash.replace(/^#/, ''));
  } catch {
    // Not an address anybody was given: a stray `%`.
    return null;
  }
  if (said === '') return null;
  if (/^\d+$/.test(said)) {
    const nth = nthFrom(said);
    return nth === null ? null : { nth };
  }
  const text = said
    .replaceAll(/heat-(\d+)-(\d+)/g, 'heat $1.$2')
    .replaceAll(/[()]/g, ' $& ')
    .replaceAll(/[ -]+/g, ' ')
    .trim();
  return { text };
}
