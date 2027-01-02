import type { Seeded } from '@/kernel/shared/typings';

import { clamp01 } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/gpu/shared/view';

import type { Loud } from '@/sound/shared/signal';

import type {
  Ladder,
  Limb,
  RoomCue,
  Underfoot,
  WithFooting,
} from '@/cube/shared/lib/acoustics';
import type { InRoom } from '@/cube/entities/world';

import { stride } from '../../steps';
import { breath, grunt, jump, landing, slip, swallow } from './body';
import { knock, pill, ring, shrinking, stepsAway, thud } from './fixture';
import { clang, huff, slap, squeak, tut } from './impatience';
import { kill } from './kill';
import { rung } from './ladder';
import { blowOut, matchbox, matchFound, strike } from './match';
import { cap } from './pen';
import { gift } from './reward';
import { splash } from './splash';
import { creak, mew, patter, pop, rustle, scrape, sheet } from './stirs';
import { gasp, glug, slop, squelch } from './wet';

/** How far to an ear's right a sound is. */
type Sided = {
  /** −1 dead left to 1 dead right; 0 ahead, behind or at the ear. */
  rightward: number;
};

/** Where a sound is for an ear: how far to its right, and how far off. */
type Bearing = Sided & {
  /** Room sides off. */
  roomsAway: number;
};

/**
 * Where `source` is for an ear at `ear` looking along `yaw` (radians, 0 east,
 * π/2 south, as a pose's). Both are in one room's frame; a source in a room
 * beside it is a point past that frame's edge.
 */
export function bearingOf(ear: InRoom, yaw: number, source: InRoom): Bearing {
  const du = source.u - ear.u;
  const dv = source.v - ear.v;
  const roomsAway = Math.hypot(du, dv);
  if (roomsAway === 0) return { rightward: 0, roomsAway };
  return {
    rightward: (dv * Math.cos(yaw) - du * Math.sin(yaw)) / roomsAway,
    roomsAway,
  };
}

/**
 * A sound a room makes on its own: where it is for the ear, how loud, and the
 * seed whatever raised it rolled from the room and the moment, so everyone
 * there hears the same knock.
 */
type Roomed = Seeded & {
  from: Bearing;
  /** 0 to 1, as loud as it would be beside the ear. */
  loud: number;
};

/** A place from the head, in room sides: x to its right, y up, z behind it. */
export type Positioned = { position: Vec3 };

/** A sound placed relative to the head, muffled when a slab intervenes. */
type Spatial = Positioned & { muffled: boolean };

type Step = WithFooting & { strength: number };

/** Something to be heard once, now. */
export type SoundCue =
  | (Step & { kind: 'step' })
  | (Step &
      Roomed & {
        kind: 'footfall';
        spatial: Spatial;
        scale: number;
      })
  | { kind: 'jump' }
  | { kind: 'landing'; speed: number }
  | { kind: 'pill' }
  | { kind: 'swallow' }
  | { kind: 'rung'; limb: Limb; ladder: Ladder }
  | { kind: 'splash' | 'slip'; strength: number }
  | { kind: 'breath'; effort: number }
  | { kind: 'grunt' }
  | { kind: 'shrink' }
  | { kind: 'matchbox' }
  | { kind: 'match-found' }
  | { kind: 'cap' }
  | { kind: 'sheet' }
  | { kind: 'strike'; catches: boolean }
  | { kind: 'blow-out' }
  | { kind: 'gift' }
  | { kind: 'kill' }
  | (Roomed & { kind: RoomCue });

/** Seconds the shrink is heard for. */
export const SHRINK_SECONDS = 3;

/**
 * The samples of `cue` at `rate`, on a floor that is `footing` underfoot. A
 * step names its own footing; a landing, a slip and steps going away take the
 * floor's.
 */
export function samplesOf(
  cue: SoundCue,
  footing: Underfoot,
  seed: number,
  rate: number,
): Float32Array<ArrayBuffer> {
  switch (cue.kind) {
    case 'step':
    case 'footfall': {
      return stride(cue.footing, cue.strength, seed, rate);
    }
    case 'jump': {
      return jump(seed, rate);
    }
    case 'landing': {
      return landing(cue.speed, footing, seed, rate);
    }
    case 'pill': {
      return pill(seed, rate);
    }
    case 'swallow': {
      return swallow(seed, rate);
    }
    case 'rung': {
      return rung(cue.ladder, cue.limb, seed, rate);
    }
    case 'splash': {
      return splash(cue.strength, seed, rate);
    }
    case 'slip': {
      return slip(cue.strength, footing, seed, rate);
    }
    case 'breath': {
      return breath(cue.effort, seed, rate);
    }
    case 'grunt': {
      return grunt(seed, rate);
    }
    case 'shrink': {
      return shrinking(SHRINK_SECONDS, seed, rate);
    }
    case 'matchbox': {
      return matchbox(seed, rate);
    }
    case 'match-found': {
      return matchFound(seed, rate);
    }
    case 'cap': {
      return cap(seed, rate);
    }
    case 'sheet': {
      return sheet(seed, rate);
    }
    case 'strike': {
      return strike(cue.catches, seed, rate);
    }
    case 'blow-out': {
      return blowOut(seed, rate);
    }
    case 'gift': {
      return gift(seed, rate);
    }
    case 'kill': {
      return kill(seed, rate);
    }
    case 'ring': {
      return ring(seed, rate);
    }
    case 'knock': {
      return knock(seed, rate);
    }
    case 'thud': {
      return thud(seed, rate);
    }
    case 'steps': {
      return stepsAway(footing, seed, rate);
    }
    case 'creak': {
      return creak(seed, rate);
    }
    case 'rustle': {
      return rustle(seed, rate);
    }
    case 'pop': {
      return pop(seed, rate);
    }
    case 'mew': {
      return mew(seed, rate);
    }
    case 'scrape': {
      return scrape(seed, rate);
    }
    case 'patter': {
      return patter(seed, rate);
    }
    case 'squeak': {
      return squeak(seed, rate);
    }
    case 'slap': {
      return slap(seed, rate);
    }
    case 'clang': {
      return clang(seed, rate);
    }
    case 'tut': {
      return tut(seed, rate);
    }
    case 'huff': {
      return huff(seed, rate);
    }
    case 'squelch': {
      return squelch(seed, rate);
    }
    case 'glug': {
      return glug(seed, rate);
    }
    case 'slop': {
      return slop(seed, rate);
    }
    case 'gasp': {
      return gasp(seed, rate);
    }
    default: {
      throw new TypeError(`Not a cue: ${String(cue satisfies never)}`);
    }
  }
}

/** The share of a sound sent through the room's reverb, 0 to 1. */
export type Reverberant = { reverb: number };

/** How a sound sits in the mix. */
export type Mix = Loud &
  Reverberant & {
    spatial?: Spatial;
    /** −1 left to 1 right. */
    stereo: number;
  };

/** A mix and the speed its samples play at, 1 as they were made. */
export type Voiced = Mix & { playbackRate: number };

/** The cues that are the body's own: they shrink with it. */
const BODILY: ReadonlySet<SoundCue['kind']> = new Set([
  'step',
  'jump',
  'landing',
  'slip',
  'breath',
  'grunt',
  'swallow',
]);

const GAINS: Record<Exclude<SoundCue['kind'], RoomCue | 'footfall'>, number> = {
  step: 0.55,
  jump: 0.4,
  landing: 0.8,
  pill: 0.45,
  swallow: 0.5,
  rung: 0.6,
  splash: 0.7,
  slip: 0.6,
  breath: 0.35,
  grunt: 0.5,
  shrink: 0.6,
  matchbox: 0.3,
  'match-found': 0.25,
  cap: 0.35,
  sheet: 0.4,
  strike: 0.5,
  'blow-out': 0.35,
  gift: 0.22,
  kill: 0.6,
};

/** Room sides at which a room's sound has lost half its level. */
const HALF_AWAY = 0.6;

const pitchOf = (size: number) => size ** -0.35;

/**
 * How `cue` is played to a body of `scale` (1 a whole person of the floor, ½
 * one about to be the next floor's). The body's own sounds get lighter and
 * higher as it shrinks, the room's stay the room's; a room's sound fades,
 * moves aside and takes on more of the room with distance.
 */
export function voicedOf(cue: SoundCue, scale: number): Voiced {
  if ('from' in cue) {
    const size = cue.kind === 'footfall' ? cue.scale : 1;
    const spatial = cue.kind === 'footfall' ? cue.spatial : undefined;
    const { rightward, roomsAway } = cue.from;
    return {
      loudness:
        (clamp01(cue.loud) * Math.sqrt(size)) /
        (1 + (roomsAway / HALF_AWAY) ** 2),
      // A source at the ear is in neither one: it moves aside as it moves off.
      stereo: rightward * clamp01(roomsAway / 0.3),
      reverb: clamp01(0.35 + 0.5 * roomsAway),
      // Compare both bodies in units of the listener’s floor.
      playbackRate: cue.kind === 'footfall' ? pitchOf(size / scale) : 1,
      ...(spatial === undefined ? {} : { spatial }),
    };
  }
  const size = BODILY.has(cue.kind) ? Math.min(1, Math.max(0.25, scale)) : 1;
  return {
    loudness: GAINS[cue.kind] * Math.sqrt(size),
    stereo: 0,
    reverb: 0.3,
    playbackRate: pitchOf(size),
  };
}
