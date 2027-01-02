import { useCallback, useEffect, useState } from 'react';

import { claimIn } from '@/cube/shared/backend-protocol';
import { worldNow } from '@/cube/shared/world-clock';
import { isTakenIn } from '@/cube/entities/ledger';
import { carriedBy } from '@/cube/entities/world';
import { playerNow } from '@/cube/features/account';
import { creatureInFragment, hungIn } from '@/cube/features/creatures';
import { restroomOf } from '@/cube/features/cubons';
import { drawingsNow } from '@/cube/features/link';
import { EYE_HEIGHT, plantedMaze, plantedPace } from '@/cube/features/player';
import { world } from '@/cube/widgets/session';
import { strolled, strollsFound } from '@/cube/widgets/strolls';

import { seeing } from '../../seeking';
import { carriageAt, rideOf } from '../../trains';
import { claimInFragment, isClaimable } from '../lib/cubon-link';
import { inStall } from '../lib/in-stall';
import { backFrom, carriedTo, fallenAt } from '../lib/rising';
import { type Start, startOf, writeAwake, writeNowhere } from '../lib/start';
import { leftNow } from './use-last-place';

/** A walk: from `start`, or, given none, from its URL; `opens`, the page's first. */
export type Visit = { start: Start | null; opens: boolean };

/** Where a player goes with no walking there. */
export type Gone = {
  /** Where their last trip to a room of theirs came out, null before one. */
  gone: Start | null;
};

/** Whether the page was only loaded again where it was. */
const isReloaded = (): boolean =>
  performance
    .getEntriesByType('navigation')
    .some((entry) => 'type' in entry && entry.type === 'reload');

const fragmentNow = (): string => globalThis.location.hash.slice(1);

/** Whether the URL is a link to a cubon that somebody signed in opened: it gets them the cubon where they are. */
const isClaimedHere = (): boolean =>
  claimInFragment(fragmentNow()) !== null && playerNow() !== null;

/** Where the cubon `claim` is on brings whoever opens a link to it signed out; null where it brings nobody anywhere. */
async function broughtBy(claim: string): Promise<Start | null> {
  const cubon = claimIn(claim);
  if (cubon === null || playerNow() !== null) return null;
  if (!(await isClaimable(claim))) return null;
  const isTaken = isTakenIn(world.told().altered);
  return inStall(restroomOf(plantedMaze, cubon.id, isTaken));
}

/** Where whoever opens a link to the creature called `name` starts: by it, wherever it is now; null where the drawing of none such hangs. */
async function besideCreature(name: string): Promise<Start | null> {
  const drawings = (await drawingsNow()) ?? world.told().altered.drawings;
  const own = hungIn(plantedMaze, drawings).find(
    ([creature]) => creature.name === name,
  );
  if (own === undefined) return null;
  const [creature, room] = own;
  const seeks = { creature, room, pace: plantedPace(room) };
  const standsAt = seeing(seeks, strolled);
  // The first look only asks for the stroll.
  standsAt(worldNow());
  await strollsFound();
  const pose = standsAt(worldNow());
  return { ...carriedTo(pose), pose, seeks, isArrival: true };
}

/**
 * `start`, in the train its player left on, wherever that has got to, which no
 * one is taxed for; on foot where they were if the world has no such train any
 * more.
 */
async function onTheirTrain(start: Start): Promise<Start> {
  const { aboard, pose } = start;
  const rides = aboard ? await rideOf(aboard, pose) : null;
  if (rides === null) return start;
  const carried = carriedBy(carriageAt(rides, worldNow()), rides.aboard, pose);
  return {
    ...start,
    pose: { ...carried, eyeAbove: EYE_HEIGHT },
    isArrival: undefined,
    rides,
  };
}

/** Where a page's URL, and the place its player left, have a walk start: null for a URL that leads nowhere. */
async function startByUrl(
  opens: boolean,
  query: URLSearchParams,
): Promise<Start | null> {
  const { death, isHunted } = world.told();
  if (death !== null) return fallenAt(death);
  const fragment = fragmentNow();
  const sought = creatureInFragment(fragment);
  if (sought !== null) return besideCreature(sought);
  const claim = claimInFragment(fragment);
  const brought = claim === null ? null : await broughtBy(claim);
  if (brought !== null) return { ...brought, isArrival: true };
  const left = opens || claim !== null ? leftNow() : null;
  const start = await startOf(query, claim === null ? fragment : '');
  if (start === null) return null;
  const back = left === null ? start : backFrom(start, left, isHunted);
  const isUntold = opens && back.ashore !== null && world.told().left === null;
  const from: Start = isUntold ? { ...back, isUntold } : back;
  // Loaded again, the page goes straight on with a walk past its waking.
  if (from.ashore === 'awake') writeAwake();
  return opens && isReloaded() ? from : { ...from, isArrival: true };
}

/** Where `visit` starts: null for a URL that leads nowhere. */
export async function startOfVisit(
  { start: given, opens }: Visit,
  query: URLSearchParams,
): Promise<Start | null> {
  const start = given ?? (await startByUrl(opens, query));
  return start && onTheirTrain(start);
}

/** The walk under way, and the way to start another; each new `gone` starts one there. */
export function useVisit({ gone }: Gone) {
  const [visit, setVisit] = useState<Visit>({ start: gone, opens: true });
  const [followed, setFollowed] = useState(gone);
  if (followed !== gone) {
    setFollowed(gone);
    setVisit({ start: gone, opens: false });
  }
  // Back from a portal's far side leads to where the walk went through it.
  useEffect(() => {
    const revisit = (): void => {
      if (isClaimedHere()) return;
      setVisit({ start: null, opens: false });
    };
    globalThis.addEventListener('popstate', revisit);
    return () => {
      globalThis.removeEventListener('popstate', revisit);
    };
  }, []);
  /** Has the walk go on from `start`, wherever its URL has it. */
  const goOn = useCallback((start: Start): void => {
    writeNowhere();
    setVisit({ start, opens: false });
  }, []);
  return { visit, goOn };
}
