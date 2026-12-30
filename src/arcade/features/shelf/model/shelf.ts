import { z } from 'zod';

/** A game somebody has played here. */
const playedSchema = z.object({
  /** Its sentence. */
  text: z.string().min(1),
  title: z.string(),
  /** Which machine of the row it stands in; null for one that was said. */
  nth: z.number().int().positive().nullable(),
  best: z.number().nonnegative(),
  /** Whether a round has been won that the expert never got through. */
  isFeat: z.boolean(),
  /** The cabinets of the cube it has been played at, each by its floor, its room and its number there. */
  places: z.array(z.string()).optional(),
});
export type Played = z.infer<typeof playedSchema>;

/** How many games are kept, the latest first; a feat is never dropped for a newer game. */
const KEPT = 60;

/** The games in `raw`, whatever of it has been damaged left out. */
export function gamesFrom(raw: unknown): Played[] {
  return z
    .array(z.unknown())
    .catch([])
    .parse(raw)
    .flatMap((one) => {
      const { success, data } = playedSchema.safeParse(one);
      return success ? [data] : [];
    });
}

/** The best score `games` have for the game `text` says; null for one never played. */
export const bestIn = (games: readonly Played[], text: string): number | null =>
  games.find((game) => game.text === text)?.best ?? null;

/** `games` once `game` has been played: it goes first, with the best and every place of all its plays. */
export function shelved(games: readonly Played[], game: Played): Played[] {
  const before = games.find(({ text }) => text === game.text);
  const places = [
    ...new Set([...(before?.places ?? []), ...(game.places ?? [])]),
  ];
  const now = {
    ...game,
    nth: game.nth ?? before?.nth ?? null,
    best: Math.max(game.best, before?.best ?? 0),
    isFeat: game.isFeat || (before?.isFeat ?? false),
    ...(places.length > 0 && { places }),
  };
  return [now, ...games.filter((one) => one !== before)].filter(
    ({ isFeat }, at) => at < KEPT || isFeat,
  );
}
