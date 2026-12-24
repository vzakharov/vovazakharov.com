import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose, Seeded, WithId } from '@/kernel/shared/typings';

import type { Being } from '@/cube/shared/backend-protocol';
import type { WithFooting } from '@/cube/shared/lib/acoustics';
import type { Rendering } from '@/cube/shared/lib/rendering';

import { type Cries, repertoire } from '../../repertoire';
import { beginsAt, cryAt, turnAt } from './cries';
import type { Follower, Following, LetGo } from './follower';
import { matchHeard } from './match';
import {
  cutoffAt,
  hushAt,
  type Law,
  LAWS,
  levelAt,
  type Reach,
  reverbAt,
} from './reach';

/** Where a body is, for the ear. */
type Placed = { from: Reach };

/** Something that is a being, and in what state. */
export type Living = { being: Being };

/**
 * Footfalls a gait has come to, counted from anywhere: a foot lands at every
 * whole one, so what is seen and what is heard are one gait.
 */
export type Gaited = { gait: number };

/** Something that sounds for as long as it is there: which, and where. */
type Sounding = WithId & Placed;

/** One that sounds as itself: what it has of its own is rolled from its seed. */
type OneOfMany = Sounding & Seeded;

/** A being and where it is, which is all its loudness turns on. */
type BeingFrom = Living & Placed;

/** A being, as an ear has it. */
export type HeardBeing = OneOfMany & BeingFrom & WithFooting & Gaited;

/** A shower running, and whether somebody stands in it. */
export type HeardShower = OneOfMany & { taken: boolean };

export type HeardBodies = {
  beings: readonly HeardBeing[];
  showers: readonly HeardShower[];
  /** When the match in the player's own hand was struck, if one is lit. */
  struckAt?: number | null;
};

/** Sources sounding at once, the nearest first. */
const MOST = 16;

/** Seconds from the water reaching it to its opinion of the water. */
const RELIEVED = 1.1;

/** Seconds a voice breaks off over, a flame dies over, and a source is let go over. */
const CUT = 0.07;
const DOUSED = 0.5;
const GONE = 0.3;

/** How hard a mannequin's foot comes down, running and hunting. */
const RUNNING = 1;
const HUNTING = 0.12;

const BEING_STRANDS = ['voice', 'fire', 'steps', 'burst'] as const;
type BeingStrand = (typeof BEING_STRANDS)[number];

const SHOWER_STRANDS = ['tile', 'body'] as const;

/** A being's source, and what has been played on it in its state so far. */
type Kept = Gaited & {
  source: Follower<BeingStrand>;
  /** The state, by name and by when it began. */
  state: string;
  played: Set<string>;
  /** What stops with the state. */
  held: LetGo[];
  fire: LetGo | null;
};

type KeptShower = {
  source: Follower<(typeof SHOWER_STRANDS)[number]>;
  poured: boolean;
};

const placed = (from: Reach) => ({
  ...pick(from, 'position'),
  dulledAt: cutoffAt(from),
  reverb: reverbAt(from),
});

/** How loud each strand of a being in its state is where the ear is. */
function levelsOf(
  { being: { state }, from }: BeingFrom,
  share = 1,
): Record<BeingStrand, number> {
  const lit = state === 'lit';
  const heard = (law: Law): number => share * levelAt(law, from);
  return {
    voice: heard(lit ? LAWS.scream : LAWS.relief),
    fire: lit ? heard(LAWS.fire) : 0,
    steps: heard(lit ? LAWS.running : LAWS.hunting),
    burst: heard(
      lit ? LAWS.ignition : state === 'doused' ? LAWS.hiss : LAWS.stinger,
    ),
  };
}

/** The screams' levels, summed, past which each gives way to the rest. */
const CROWDED = 2;

/** What is left of each being's level, so that a crowd of them does not clip. */
function sharedBy(beings: readonly BeingFrom[]): number {
  let screaming = 0;
  for (const body of beings) screaming += levelsOf(body).voice;
  return Math.min(1, Math.sqrt(CROWDED / Math.max(screaming, CROWDED)));
}

const audible = (levels: Record<string, number>): boolean =>
  Object.values(levels).some((level) => level > 0);

const secondsOf = ({ samples, rate }: Rendering): number =>
  samples.length / rate;

/** The nearest `MOST` of `bodies`, those out of earshot left out. */
function nearest({ beings, showers }: HeardBodies) {
  const near = [
    ...beings.filter((body) => audible(levelsOf(body))),
    ...showers.filter(({ from }) => levelAt(LAWS.water, from) > 0),
  ]
    .toSorted((a, b) => a.from.sidesOff - b.from.sidesOff)
    .slice(0, MOST);
  const chosen = new Set<Sounding>(near);
  return {
    beings: beings.filter((body) => chosen.has(body)),
    showers: showers.filter((shower) => chosen.has(shower)),
  };
}

/** Sets `sound` going round on `strand`, at the clock's own place in it. */
const loop = <Strand extends string>(
  source: Follower<Strand>,
  strand: Strand,
  sound: Rendering,
  seed: number,
  nowMs: number,
): LetGo =>
  source.play(strand, sound, {
    loop: true,
    // Each source at its own remove, so two of them are not one twice as loud.
    into: (nowMs / 1000 + (seed % 97)) % secondsOf(sound),
  });

/** Lets go of whatever `kept` holds that `present` does not name. */
function prune<Each extends { source: { letGo: LetGo } }>(
  kept: Map<string, Each>,
  present: readonly WithId[],
): void {
  const here = new Set(present.map(({ id }) => id));
  for (const [id, { source }] of kept) {
    if (here.has(id)) continue;
    source.letGo(GONE);
    kept.delete(id);
  }
}

/** What keeps the sound of every body and shower going from frame to frame. */
export type Bodies = CanDispose & {
  /** What an ear hears of `bodies` at `nowMs` since the epoch; called each frame. */
  hear: (bodies: HeardBodies, nowMs: number) => void;
};

/**
 * The sound of the beings and the showers about an ear, played into a scape
 * with the screams of `cries`. Everything timed is timed from when its state
 * began, so an ear that comes late comes in on the same scream as everyone.
 */
export function bodiesHeard({ follow, hush }: Following, cries: Cries): Bodies {
  const sounds = repertoire(cries);
  const beings = new Map<string, Kept>();
  const showers = new Map<string, KeptShower>();
  const match = matchHeard(follow, sounds);
  /** Plays `sound`, begun at `began`, from wherever in it `nowMs` is, once. */
  const once = (
    kept: Kept,
    strand: BeingStrand,
    name: string,
    sound: Rendering | null,
    [began, nowMs]: readonly [number, number],
  ): void => {
    if (sound === null || kept.played.has(name)) return;
    kept.played.add(name);
    const age = (nowMs - began) / 1000;
    if (age >= secondsOf(sound)) return;
    kept.held.push(
      kept.source.play(strand, sound, {
        after: Math.max(0, -age),
        into: Math.max(0, age),
      }),
    );
  };

  const scream = (kept: Kept, { being, seed }: HeardBeing, nowMs: number) => {
    const now = turnAt((nowMs - being.since) / 1000);
    const cry = cryAt(seed, now);
    // Counted from when it was lit, so one lit again screams something new.
    const which = Math.floor(being.since / 1000) + now;
    const sound = sounds.scream(seed, which, nowMs);
    // The next one is asked for early, so it is made by its turn.
    sounds.scream(seed, which + 1, nowMs);
    if (sound === null) return;
    const began = being.since + beginsAt(cry, secondsOf(sound)) * 1000;
    once(kept, 'voice', `cry/${String(now)}`, sound, [began, nowMs]);
  };

  /** What `body` is heard doing in the state it is in. */
  const act = (kept: Kept, body: HeardBeing, nowMs: number): void => {
    const {
      seed,
      being: { state, since },
    } = body;
    switch (state) {
      case 'lit': {
        once(kept, 'burst', 'ignition', sounds.shot('ignition'), [
          since,
          nowMs,
        ]);
        scream(kept, body, nowMs);
        const fire = sounds.loop('fire');
        if (fire !== null)
          kept.fire ??= loop(kept.source, 'fire', fire, seed, nowMs);
        sounds.shot('hiss');
        return;
      }
      case 'doused': {
        once(kept, 'burst', 'hiss', sounds.shot('hiss'), [since, nowMs]);
        const relief = sounds.relief(seed, nowMs);
        const began = since + RELIEVED * 1000;
        once(kept, 'voice', 'relief', relief, [began, nowMs]);
        sounds.shot('stinger');
        return;
      }
      case 'hunting': {
        // Made while there is time: it may not come late.
        sounds.shot('stinger');
        return;
      }
      case 'lunging': {
        once(kept, 'burst', 'stinger', sounds.shot('stinger'), [since, nowMs]);
        return;
      }
      // It is done with everyone: its steps are all there is to hear.
      case 'homing': {
        return;
      }
      default: {
        throw new TypeError(`Not a state: ${String(state satisfies never)}`);
      }
    }
  };

  const walk = (kept: Kept, body: HeardBeing): void => {
    const strength = body.being.state === 'lit' ? RUNNING : HUNTING;
    const before = Math.floor(kept.gait);
    const now = Math.floor(body.gait);
    kept.gait = body.gait;
    const sound = sounds.step(body.footing, strength, now);
    // A jump of several is a body lost and found, not that many feet.
    if (now === before || Math.abs(now - before) > 2 || sound === null) return;
    kept.source.play('steps', sound);
  };

  const hearBeing = (body: HeardBeing, share: number, nowMs: number): void => {
    const { id, gait, from, being } = body;
    const { state: name, since } = being;
    const state = `${name}/${String(since)}`;
    let kept = beings.get(id);
    if (kept === undefined) {
      const source = follow(BEING_STRANDS);
      if (source === null) return;
      const played = new Set<string>();
      kept = { source, state, gait, played, held: [], fire: null };
      beings.set(id, kept);
    }
    if (kept.state !== state) {
      kept.state = state;
      kept.played.clear();
      for (const letGo of kept.held.splice(0)) letGo(CUT);
      if (name !== 'lit') {
        kept.fire?.(DOUSED);
        kept.fire = null;
      }
    }
    kept.source.place({
      ...placed(from),
      levels: levelsOf(body, share),
    });
    act(kept, body, nowMs);
    walk(kept, body);
  };

  const hearShower = (
    { id, seed, from, taken }: HeardShower,
    nowMs: number,
  ): void => {
    let kept = showers.get(id);
    if (kept === undefined) {
      const source = follow(SHOWER_STRANDS);
      if (source === null) return;
      kept = { source, poured: false };
      showers.set(id, kept);
    }
    const level = levelAt(LAWS.water, from);
    kept.source.place({
      ...placed(from),
      levels: { tile: taken ? 0.4 * level : level, body: taken ? level : 0 },
    });
    if (kept.poured) return;
    const tile = sounds.loop('tile');
    const body = sounds.loop('body');
    if (tile === null || body === null) return;
    kept.poured = true;
    loop(kept.source, 'tile', tile, seed, nowMs);
    loop(kept.source, 'body', body, seed, nowMs);
  };

  return {
    hear: (bodies, nowMs) => {
      const near = nearest(bodies);
      prune(beings, near.beings);
      prune(showers, near.showers);
      sounds.forget(nowMs);
      match.burn(bodies.struckAt ?? null, nowMs);
      const share = sharedBy(near.beings);
      for (const body of near.beings) hearBeing(body, share, nowMs);
      for (const shower of near.showers) hearShower(shower, nowMs);
      const revenants = near.beings.filter(
        ({ being: { state } }) => state === 'hunting' || state === 'lunging',
      );
      hush(Math.min(1, ...revenants.map(({ from }) => hushAt(from))));
    },
    dispose: () => {
      sounds.stop();
      prune(beings, []);
      prune(showers, []);
      match.letGo(GONE);
    },
  };
}
