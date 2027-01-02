import { type Entry, shownId } from '@/cube/shared/backend-protocol';

/**
 * The public ID of the player `named` is of, by that ID or by the name they are
 * shown by, among those `entries` tell of; throws where that is nobody, or
 * several. The entries may be several worlds' together: one player may be in
 * more than one.
 */
export function playerNamed(entries: readonly Entry[], named: string): string {
  const players = new Set(
    entries.flatMap((entry) =>
      entry.about === 'player' ? [entry.player] : [],
    ),
  );
  if (players.has(named)) return named;
  const name = named.toLowerCase();
  const [only, ...others] = [...players].filter(
    (id) => shownId(id).toLowerCase() === name,
  );
  if (only === undefined) throw new Error(`No “${named}” has ever signed in`);
  if (others.length > 0)
    throw new Error(
      `Several are “${named}”; name one: ${[only, ...others].join(', ')}`,
    );
  return only;
}
