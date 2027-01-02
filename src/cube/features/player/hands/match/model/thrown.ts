import { lerp } from '@/scene/shared/lib/ease';

import {
  burningAt,
  cross,
  dot,
  MATCH,
  type MatchAt,
  matchQuads,
  minus,
  plus,
  type Quad,
  times,
  unit,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import {
  type Flight,
  flightOf,
  rise,
  type Thrown,
  type View,
} from '../../../body';
import { flameOf, flameQuads, PUFF, type Puff, smokeQuads } from './flame';
import { matchPlaced } from './matches';

/** How far a flight arcs over the straight way down, and how high the hop after it is, in room sides. */
const ARC = 0.085;
const HOP = 0.014;

/**
 * How many half turns a match makes in the air, how far round it swings, in
 * radians, to lie across the way it came, and the share of both left for its
 * hop.
 */
const HALF_TURNS = 3;
const SWINGS = 1.1;
const SETTLES = 0.08;

/**
 * How many times itself a match and its smoke are drawn by the time they are
 * on the floor, where what fills a hand would be a speck.
 */
const GROWS = { match: 2.2, smoke: 5 };

/** How much of its flame a flight blows off. */
const BLOWN = 0.4;

/** Seconds a match on the floor takes to smoulder to its end. */
const SMOULDERS = 1.2;

/** A match on its way, and the scale it is `drawnAt`. */
type OnWay = { match: MatchAt; drawnAt: number };

/** How far along the floor `flight` has come, 0 to 1. */
const overFloor = ({ crossed }: Flight): number => Math.min(1, crossed);

/**
 * The way `thrown` goes, in the frame of the room it was thrown in: out of
 * the pinch that let go of it, end over end, and down flat on the floor.
 */
function pathOf({
  from,
  was,
  landing,
  groundThere,
  plunging,
}: Thrown): (at: Flight) => OnWay {
  const { scale } = from;
  const { match } = matchPlaced(from, null, was);
  const begins = plus(
    match.tail,
    times(match.pointing, (MATCH.long / 2) * scale),
  );
  const lies = groundThere + (MATCH.head / 2) * GROWS.match * scale;
  const ends: Vec3 = [landing.u, lies, landing.v];
  const forth = unit([ends[0] - begins[0], 0, ends[2] - begins[2]]);
  const across = cross(forth, UP);
  const [along, over] = [dot(match.pointing, forth), match.pointing[1]];
  const aside = dot(match.pointing, across);
  const reach = Math.hypot(along, over);
  const tilted = Math.atan2(over, along);
  const flat = Math.PI * Math.round(tilted / Math.PI - HALF_TURNS);
  return (flight) => {
    const { crossed, hopped } = flight;
    const share = overFloor(flight);
    const drawnAt = scale * lerp(1, GROWS.match, share);
    const half = (MATCH.long / 2) * drawnAt;
    const turning = crossed * (1 - SETTLES) + hopped * SETTLES;
    const tilt = lerp(tilted, flat, turning);
    const swung = SWINGS * turning;
    const [cos, sin] = [Math.cos(swung), Math.sin(swung)];
    const level = reach * Math.cos(tilt);
    const pointing = plus(
      times(UP, reach * Math.sin(tilt)),
      plus(
        times(forth, level * cos - aside * sin),
        times(across, level * sin + aside * cos),
      ),
    );
    const falls =
      lerp(begins[1], lies, crossed) +
      4 * ARC * scale * crossed * (1 - crossed) +
      4 * HOP * scale * hopped * (1 - hopped);
    const middle: Vec3 = [
      lerp(begins[0], ends[0], share),
      // Neither end of it goes into the floor.
      plunging ? falls : Math.max(falls, lies + half * Math.abs(pointing[1])),
      lerp(begins[2], ends[2], share),
    ];
    return {
      match: { tail: minus(middle, times(pointing, half)), pointing },
      drawnAt,
    };
  };
}

/** The flame `thrown` still has as it flies, null where it has none: where it is, how high it reaches, and its light. */
export function thrownFlame(thrown: Thrown) {
  const { was, thrownFor } = thrown;
  const flight = flightOf(thrown);
  if (was.state !== 'lit' || flight.downFor >= 0) return null;
  const { match, drawnAt } = pathOf(thrown)(flight);
  const caughtFor = was.caughtFor + thrownFor;
  const left = 1 - BLOWN * overFloor(flight);
  const { reaches, bright } = flameOf({ ...was, caughtFor }, drawnAt);
  return {
    foot: burningAt(match, drawnAt, was.burnt),
    reaches: reaches * left,
    bright: bright * left,
    caughtFor,
  };
}

/** `thrown` as an eye of `facing` sees it: flying, its flame blown low and its smoke behind it, then smoking on the floor until it is gone. */
export function thrownQuads(thrown: Thrown, facing: View): Quad[] {
  const { from, was, thrownFor } = thrown;
  const { n, x, y, scale } = from;
  const seen = { facing, room: { n, x, y } };
  const path = pathOf(thrown);
  const flight = flightOf(thrown);
  const { leftFor } = flight;
  const { match, drawnAt } = path(flight);
  const flame = thrownFlame(thrown);
  const charredAt = ({ downFor }: Flight): number =>
    lerp(was.burnt, 1, rise(downFor, 0, SMOULDERS));
  /** How long before it was let go it began to smoke. */
  const smoked = was.state === 'lit' ? 0 : was.stateFor;
  const puffAt = (since: number): Puff => {
    const at = flightOf({ ...thrown, thrownFor: Math.max(0, since - smoked) });
    const then = path(at);
    return {
      over: burningAt(then.match, then.drawnAt, charredAt(at)),
      plume: PUFF * scale * lerp(1, GROWS.smoke, overFloor(at)),
    };
  };
  return [
    ...(leftFor > 0
      ? matchQuads(match, drawnAt, seen.room, charredAt(flight))
      : []),
    ...(flame === null
      ? []
      : flameQuads(flame.foot, flame.reaches, flame.caughtFor, seen)),
    ...smokeQuads(
      puffAt,
      smoked + thrownFor,
      seen,
      smoked + thrownFor + leftFor,
    ),
  ];
}
