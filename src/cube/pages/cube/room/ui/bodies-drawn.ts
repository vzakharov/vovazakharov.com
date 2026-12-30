import type { WithId } from '@/kernel/shared/typings';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { Quad } from '@/cube/entities/world';
import {
  type Badge,
  badgeOf,
  type Firelight,
  firelightOf,
  type NearPortals,
  someoneAt,
  standingOf,
} from '@/cube/features/happenings';

import { bodyOn, type Track, type Whoever } from '../../others';
import type { Settings } from '../../creatures';
import type { Viewed } from './cube-mesh';

/** The rooms bodies are drawn in, and what is known of them. */
export type InView = Viewed & Settings;

type Among = {
  /** The page's own body, which a being may look at though nothing here draws it. */
  own: (WithId & { at: Whoever }) | null;
  /** Whether a body followed is to be drawn at all. */
  shows: (track: Track) => boolean;
};

/**
 * The bodies of `tracks` that stand in the rooms in view, on prepared `floors`,
 * as they are at `epochMs`, their fires and their badges.
 */
export function bodiesDrawn(
  tracks: ReadonlyMap<string, Track>,
  { own, shows }: Among,
  { rooms, settingOf, isAfar }: InView,
  floors: ReadonlySet<number>,
  { epochMs, portalNear }: AtEpoch & NearPortals,
) {
  const quads: Quad[] = [];
  const fires: Firelight[] = [];
  const badges: Badge[] = [];
  const now = performance.now();
  const players = new Map<string, Whoever>();
  for (const [id, { to, being }] of tracks) {
    if (being === undefined) players.set(id, to);
  }
  if (own !== null) players.set(own.id, own.at);
  for (const track of tracks.values()) {
    const { being, to } = track;
    if (!rooms.has(to.room) || !floors.has(to.n) || !shows(track)) continue;
    const setting = being?.back === undefined ? null : settingOf(to);
    const poses =
      being?.back === undefined || setting === null
        ? null
        : standingOf(
            { setting, epochNow: epochMs / 1000, portalNear },
            being.back.beat,
          );
    const someone = { ...bodyOn(track, now, players), poses };
    quads.push(...someoneAt(someone, epochMs, isAfar(someone)));
    const light = firelightOf(someone, epochMs);
    if (light !== null) fires.push(light);
    const badge = being === undefined ? badgeOf(someone, epochMs / 1000) : null;
    if (badge !== null) badges.push(badge);
  }
  return { quads, fires, badges };
}
