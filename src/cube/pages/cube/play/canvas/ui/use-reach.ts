import { type RefObject, useRef, useState } from 'react';

import type { SignKind } from '@/cube/entities/world';

import type { MatchesPrompt } from '../../../matches';
import type { OnScreen } from '../../../others';
import type { QualityWay } from '../../../scene';
import { standOver } from '../../prompts';
import type { PillPrompt, Walk, Way } from '../../reach';

/**
 * What a press would do where the body stands, as the page shows it, and
 * `hooks`, the same ones on every render, by which the walk in `sceneRef` tells
 * of it. They are called on every frame, which renders anew only on a change:
 * React drops a set to the value the state already holds.
 */
export function useReach(sceneRef: RefObject<Walk | null>) {
  /** The kind of the sign in reach, if one is. */
  const [inReach, setInReach] = useState<SignKind | null>(null);
  /** Whether the hand would open a closed door. */
  const [atDoor, setAtDoor] = useState(false);
  /** What a press does, a sign in reach aside. */
  const [way, setWay] = useState<Way | QualityWay | null>(null);
  /** The same where it is said over what it is about, by the line in `overRef`. */
  const [wayOver, setWayOver] = useState<Way | null>(null);
  const overRef = useRef<HTMLParagraphElement>(null);
  const [pill, setPill] = useState<PillPrompt | null>(null);
  const [matches, setMatches] = useState<MatchesPrompt | null>(null);
  const [hooks] = useState(() => ({
    setInReach,
    setDoor: setAtDoor,
    setWay: (next: Way | null, over: OnScreen | null = null) => {
      if (over !== null) standOver(overRef.current, over);
      const under = over === null ? next : null;
      setWayOver(over === null ? null : next);
      setWay(sceneRef.current?.hinted(under) ?? under);
    },
    setPill,
    setMatches,
  }));
  const pressing = { inReach, atDoor, way, wayOver };
  return { reached: { pressing, overRef, pill }, matches, hooks };
}
