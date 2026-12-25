import { z } from 'zod';

/** A game somebody has played here. */
const Played = z.object({
  /** Its sentence. */
  text: z.string().min(1),
  title: z.string(),
  /** Which machine of the row it stands in; null for one that was said. */
  nth: z.number().int().positive().nullable(),
  best: z.number().nonnegative(),
  /** Whether a round has been won that the expert never got through. */
  isFeat: z.boolean(),
});
export type Played = z.infer<typeof Played>;

/** How many games are kept, the latest first; a feat is never dropped for a newer game. */
const KEPT = 60;

/** The games in `raw`, whatever of it has been damaged left out. */
export function gamesFrom(raw: unknown): Played[] {
  return z
    .array(z.unknown())
    .catch([])
    .parse(raw)
    .flatMap((one) => {
      const { success, data } = Played.safeParse(one);
      return success ? [data] : [];
    });
}

/** `games` once `game` has been played: it goes first, with the best of all its plays. */
export function shelved(games: readonly Played[], game: Played): Played[] {
  const before = games.find(({ text }) => text === game.text);
  const now = {
    ...game,
    nth: game.nth ?? before?.nth ?? null,
    best: Math.max(game.best, before?.best ?? 0),
    isFeat: game.isFeat || (before?.isFeat ?? false),
  };
  return [now, ...games.filter((one) => one !== before)].filter(
    ({ isFeat }, at) => at < KEPT || isFeat,
  );
}
