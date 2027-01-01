/** An instant's hour, as the reader's own clock has it. */
export const hourOf = (at: number): string =>
  new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(at);

/** An instant's day, as the reader's own calendar has it. */
export const dayOf = (at: number): string =>
  new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(at);

/** The reader's time zone, spelt as a place: “Europe/Belgrade”. */
export const zoneHere = (): string =>
  new Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ');

/** `ms` as a countdown says it: to the second only when it is near. */
export function left(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  if (hours > 0) return `${String(hours)} h ${String(minutes)} min`;
  if (minutes >= 5) return `${String(minutes)} min`;
  return `${String(minutes)}:${String(seconds % 60).padStart(2, '0')}`;
}
