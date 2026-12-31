import type { WithId } from '@/kernel/shared/typings';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { Quad, Settings } from '@/cube/entities/world';
import {
  type Badge,
  badgeOf,
  type Firelight,
  firelightOf,
  type NearPortals,
  someoneAt,
  standingOf,
} from '@/cube/features/happenings';
import { type Inked, type Talk, talkDrawn } from '@/cube/features/talk';

<<<<<<< HEAD
import { bodyOn, talkerOf, type Track, type Whoever } from '../../others';
import type { Settings, Viewed } from './cube-mesh';
=======
import { bodyOn, type Track, type Whoever } from '../../others';
import type { Viewed } from './cube-mesh';
>>>>>>> origin/main

/** The rooms bodies are drawn in, and what is known of them. */
export type InView = Viewed & Settings;

type Among = {
  /** The page's own body, which a being may look at though nothing here draws it. */
  own: (WithId & { at: Whoever }) | null;
  /** Whether a body followed is to be drawn at all. */
  shows: (track: Track) => boolean;
  /** What the body `id` is heard to say. */
  saidBy: (id: string) => Talk;
  /** Whether the page has the voice of whoever wears `badge` on. */
  hears: (badge: string) => boolean;
};

/**
 * The bodies of `tracks` that stand in the rooms in view, on prepared `floors`,
 * as they are at `epochMs`, their fires, their badges and their speech: its
 * bubbles among the quads, and its ink.
 */
export function bodiesDrawn(
  tracks: ReadonlyMap<string, Track>,
  { own, shows, saidBy, hears }: Among,
  { rooms, settingOf, isAfar }: InView,
  floors: ReadonlySet<number>,
  { epochMs, portalNear }: AtEpoch & NearPortals,
) {
  const quads: Quad[] = [];
  const fires: Firelight[] = [];
  const badges: Badge[] = [];
  const ink: Inked[] = [];
  const now = performance.now();
  const players = new Map<string, Whoever>();
  for (const [id, { to, being }] of tracks) {
    if (being === undefined) players.set(id, to);
  }
  if (own !== null) players.set(own.id, own.at);
  for (const [id, track] of tracks) {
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
    const afar = isAfar(someone);
    quads.push(...someoneAt(someone, epochMs, afar));
    const light = firelightOf(someone, epochMs);
    if (light !== null) fires.push(light);
    const badge = being === undefined ? badgeOf(someone, epochMs / 1000) : null;
    if (badge !== null) badges.push(badge);
    const talk = saidBy(id);
    if (talk.length === 0) continue;
    const said = talkDrawn(talk, now / 1000, talkerOf(someone), {
      isAfar: afar,
      isHeard: track.badge !== undefined && hears(track.badge),
    });
    quads.push(...said.quads);
    ink.push(...said.ink);
  }
  return { quads, fires, badges, ink };
}
