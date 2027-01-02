/** The bodies on trains, each told of by the seat it has in one, which is somewhere else by the time it is drawn. */
import type { CoachName, Presence } from '@/cube/shared/backend-protocol';
import {
  type CarriageAt,
  carriedBy,
  roomKey,
  seatIn,
} from '@/cube/entities/world';

import { moved, seedOf, type Track, type Visitor } from './visitors';

/** Where the carriage so named is at one instant; null where the page does not know. */
export type CarriageNow = (of: CoachName) => CarriageAt | null;

/** Whoever was told of at `at`, where their train has them if they are on one. */
function seated(at: Visitor, carriageNow: CarriageNow): Visitor {
  const { aboard } = at;
  const carriage = aboard === undefined ? null : carriageNow(aboard);
  if (aboard === undefined || carriage === null) return at;
  const pose = carriedBy(carriage, aboard, at);
  return { ...pose, room: roomKey(pose) };
}

/** `track` with both its ends where the train its body is on has them. */
function ridden(track: Track, carriageNow: CarriageNow): Track {
  const to = seated(track.to, carriageNow);
  if (to === track.to) return track;
  const from = seated(track.from, carriageNow);
  const u = Number(from.x - to.x) + from.u;
  const v = Number(from.y - to.y) + from.v;
  return { ...track, from: { ...from, u, v }, to };
}

/** `tracks` with every rider where their train has them. */
export function allRidden(
  tracks: ReadonlyMap<string, Track>,
  carriageNow: CarriageNow,
): ReadonlyMap<string, Track> {
  const isAnyAboard = [...tracks.values()].some(
    ({ to }) => to.aboard !== undefined,
  );
  if (!isAnyAboard) return tracks;
  return new Map(
    [...tracks].map(([id, track]) => [id, ridden(track, carriageNow)]),
  );
}

/** `track`, whose ends are where they are this instant, with the one it comes from in the train too where it ends in one, off it or not. */
function boarded(track: Track, carriageNow: CarriageNow): Track {
  const { from, to } = track;
  const { aboard, x, y } = to;
  const carriage = aboard === undefined ? null : carriageNow(aboard);
  if (aboard === undefined || carriage === null) return track;
  // What a track comes from is told in the room it ends in.
  const seat = seatIn(aboard, carriage, { ...from, x, y });
  return { ...track, from: { ...from, aboard: seat } };
}

/** Keeps in `tracks` the body a word of the world is about, now `at` where it says. */
export function keepTrack(
  tracks: Map<string, Track>,
  { id, step, being, badge }: Presence,
  at: Visitor,
  carriageNow: CarriageNow = () => null,
): void {
  const individual = being && { ...being, seed: seedOf(id) };
  const last = tracks.get(id);
  const track = moved(
    last && ridden(last, carriageNow),
    seated(at, carriageNow),
    performance.now(),
    { step, badge, being: individual },
  );
  tracks.set(id, boarded(track, carriageNow));
}
