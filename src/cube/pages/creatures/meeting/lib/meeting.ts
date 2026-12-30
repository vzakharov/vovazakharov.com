import type { WithLink } from '@/kernel/shared/typings';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  type InRoomOf,
  nightLasting,
  restroomTime,
} from '@/cube/entities/world';
import {
  type Stay,
  staysOf,
  type StrollAsked,
  strollOf,
  type Visit,
} from '@/cube/features/creatures';

import { cubeAt, plantedRoom, type Waking } from '../../waking';
import { standAside } from './stand-aside';

/** The seconds there have to be left of a stay for somebody setting out by a link to get to the cube, and see any of it. */
const TO_SEE_IT = 40;

/** Which stay of a creature's it is, told from every other, and when it comes there, in milliseconds since the epoch. */
type Expected = { ofStay: string; thereAt: number };

/** A creature's stay in a room it went to, and the address in the cube that puts one there. */
export type Meeting = InRoomOf & WithLink & Expected;

/**
 * The stay a creature can still be found at by whoever sets out now, and when
 * it comes there; null by day, for as long as it is by its own sheet, and until
 * its stroll is known.
 */
export function stayToSee(
  waking: Waking,
  { epochMs }: AtEpoch,
  strolled: (asked: StrollAsked) => readonly Visit[] | null,
): (Expected & { stay: Stay }) | null {
  const { name, pace, room: hangsIn } = waking;
  const { night, throughNight } = restroomTime(pace, { epochMs });
  if (throughNight === null) return null;
  const nightLasts = nightLasting(pace);
  const out = { night, hangsIn, nightLasts };
  const asked = strollOf(waking, out);
  const visits = asked === null ? [] : strolled(asked);
  if (visits === null) return null;
  const sinceDusk = throughNight * nightLasts;
  const stay = staysOf(waking, out, visits).find(
    ({ isErrand, to }) => isErrand && to - sinceDusk > TO_SEE_IT,
  );
  if (!stay?.enters || !stay.leaves) return null;
  const ofStay = `${name} ${String(night)} ${String(stay.from)}`;
  return { ofStay, stay, thereAt: epochMs + 1000 * (stay.from - sinceDusk) };
}

/** `stayToSee` with the way to it: `last` itself for as long as it is that one. */
export async function meetingNow(
  last: Meeting | null,
  ...asked: Parameters<typeof stayToSee>
): Promise<Meeting | null> {
  const found = stayToSee(...asked);
  if (found === null || found.ofStay === last?.ofStay) return found && last;
  const { stay, ...when } = found;
  const { room } = stay;
  const at = standAside(plantedRoom(room), stay);
  return { ...when, room, href: await cubeAt(at) };
}
