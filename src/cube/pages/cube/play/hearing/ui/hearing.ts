import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose } from '@/kernel/shared/typings';

import {
  LADDER_MATERIAL,
  type Sound,
  type Underfoot,
} from '@/cube/shared/lib/acoustics';
import { clockAt } from '@/cube/shared/lib/clock';
import type { Altered } from '@/cube/entities/ledger';
import { themeOf } from '@/cube/entities/theme';
import {
  isOutside,
  plantedWord,
  type Pose,
  type Room,
  roomKey,
  type Setting,
  type Whereabouts,
} from '@/cube/entities/world';
import {
  type Cue,
  plantedSetting,
  plantedTraits,
  plantedWalls,
} from '@/cube/features/player';
import {
  BEACH,
  bearingOf,
  bodiesHeard,
  createSoundscape,
  type Ears,
  heardFrom,
  LAWS,
  type LetGo,
  levelAt,
  placedFrom,
  type SoundCue,
  SOUNDING_ISLAND,
} from '@/cube/features/sound';
import {
  lineFor,
  mannequinCries,
  type Moment,
  utter,
  voiceOf,
} from '@/cube/features/voice';
import { createJukebox } from '@/cube/widgets/jukebox';
import { strolled } from '@/cube/widgets/strolls';

import {
  bandsOut,
  creaturesLasting,
  cryBefore,
  type Heard,
  waterIn,
} from '../../../cast';
import { FIRST_ROOM } from '../../../lens';
import {
  beingsHeard,
  type Body,
  reachOf,
  showersNear,
  underfootAt,
} from '../../../others';
import { cryingNear } from '../../../pinned';
import { lastingHeard } from './lasting';
import { telephone, type WithPhone } from './telephone';

/** What the ear hears: the body's own cues, and the rooms' sounds. */
export type Hearing = CanDispose &
  WithPhone & {
    /** Where what sounds by itself is heard: an arcade machine, and a player who talks. */
    ears: Ears;
    footfall: (cue: SoundCue) => void;
    /** Told every frame whether the page says a gift is in, which chimes once. */
    gift: (isSaid: boolean) => void;
    /** A frame's cues, of the body now at `at`, on the `floor` of a train where it is in one, at `nowMs` since the epoch. */
    body: (
      cues: readonly Cue[],
      at: Whereabouts,
      nowMs: number,
      floor?: Underfoot | null,
    ) => void;
    /** A frame's share of the outside, for an eye at `at` at `nowMs` since the epoch. */
    outside: (at: Whereabouts, nowMs: number) => void;
    /**
     * A frame's room sounds, for an ear at `pose` at `nowMs` since the epoch: the
     * rooms' own, the beings' among `bodies`, and, seen or not, the showers', the
     * cries of the drawings pinned up in `world`, what creatures are long at and
     * the music they have on.
     */
    rooms: (
      heard: readonly Heard[],
      bodies: readonly Body[],
      world: Altered,
      pose: Pose,
      nowMs: number,
    ) => void;
  };

/** The rate the voice is said at. */
const VOICE_RATE = 32_000;

/**
 * Milliseconds between two readings of the outside: each reads the sea along
 * the whole shore, and the soundscape eases between them anyway.
 */
const OUTSIDE_EVERY = 50;

/** Seconds a room sound's key is remembered after it began. */
const KEY_SECONDS = 60;

/** Seconds a ring takes to stop once the phone is picked up. */
const UNRINGS_IN = 0.02;

/** The rooms are out of earshot of the island. */
const NO_BODIES = { beings: [], showers: [] };

/** How the place an eye is in sounds, and the body's size in it, with `floor` underfoot where that is not the place's own. */
function placeOf(
  at: Whereabouts,
  floor: Underfoot | null,
): { sound: Sound; scale: number } {
  if (isOutside(at)) return { sound: BEACH, scale: 1 };
  const { sound } = themeOf(plantedWalls.dressOf(at));
  const footing = floor ?? underfootAt(at);
  return { sound: { ...sound, footing }, ...pick(at, 'scale') };
}

/**
 * What each thing a match does sounds like: its strike has the flare in it, the
 * flame and its end are the burning match's own, and one ticks on the floor as
 * it does under the fingers that find it there.
 */
const MATCH_SOUNDS = {
  'comes up': { kind: 'match-found' },
  rasps: { kind: 'strike', catches: true },
  flares: null,
  'burns down': null,
  'goes out': { kind: 'blow-out' },
  lands: { kind: 'match-found' },
} as const satisfies Record<
  Extract<Cue, { cue: 'match' }>['does'],
  SoundCue | null
>;

/** The body's cue as the soundscape plays it, or null where it is said, or heard some other way. */
function soundOf(cue: Cue, place: Sound): SoundCue | null {
  if (cue.cue === 'say') return null;
  if (cue.cue === 'match') return MATCH_SOUNDS[cue.does];
  if (cue.cue === 'step') {
    const { strength, ground } = cue;
    return { kind: 'step', strength, footing: ground ?? place.footing };
  }
  if (cue.cue === 'rung') {
    return { kind: 'rung', ...pick(cue, 'limb'), ladder: LADDER_MATERIAL };
  }
  if (cue.cue === 'splash' || cue.cue === 'slip') {
    return { kind: cue.cue, ...pick(cue, 'strength') };
  }
  if (cue.cue === 'landing') {
    const { speed } = cue;
    return { kind: 'landing', speed };
  }
  return { kind: cue.cue };
}

/** The music an ear at `pose` hears of all there is at an instant: the loudest of it, from no side, through whatever walls are between; null in silence. */
function musicHeard(pose: Pose, now: Parameters<typeof bandsOut>[1]) {
  const [loudest] = bandsOut(pose, now)
    .map(({ songs, second, ...band }) => {
      const reach = reachOf(plantedWalls, pose, band);
      const loudness = levelAt(LAWS.music, reach);
      return {
        songs,
        second,
        loudness,
        ...pick(placedFrom(reach), 'dulledAt'),
      };
    })
    .toSorted((one, other) => other.loudness - one.loudness);
  return loudest !== undefined && loudest.loudness > 0 ? loudest : null;
}

/** `room` as it stands, but for its hole, which neither a shower nor a phone asks for. */
const settingAt = (room: Room): Setting => plantedSetting(room);

/**
 * The cube's ear for `canvas`: silent until the first press on it or key
 * anywhere, as browsers ask, then the floor's room tone, the body's own
 * sounds, its voice, and each room sound in view on the eye's floor once,
 * from where it is. `nameOf` is the player's public name, null while they have
 * none.
 */
export function hear(
  canvas: HTMLCanvasElement,
  nameOf: () => string | null,
): Hearing {
  const scape = createSoundscape();
  const following = bodiesHeard(scape, mannequinCries(VOICE_RATE));
  const showers = showersNear(settingAt);
  const crying = cryingNear(settingAt, cryBefore);
  const jukebox = createJukebox(scape);
  const lasting = lastingHeard(scape, VOICE_RATE);
  /** What stops the last ring heard from each room. */
  const rings = new Map<string, LetGo>();
  const phone = telephone({
    scape,
    settingAt,
    word: plantedWord,
    nameOf,
    rate: VOICE_RATE,
    clack: () => {
      scape.cue({ kind: 'pill' });
    },
    unring: (room) => {
      rings.get(roomKey(room))?.(UNRINGS_IN);
    },
  });
  const unlock = (): void => {
    scape.unlock();
  };
  canvas.addEventListener('pointerdown', unlock);
  globalThis.addEventListener('keydown', unlock);
  /** The room sounds already played, by key, and when each began. */
  const played = new Map<string, number>();
  /** When the outside was last read, on the page's own clock. */
  let outsideRead = -Infinity;
  /** When the match was lit, null once it is out before its time or thrown to the floor. */
  let struckAt: number | null = null;
  /** Whether the gift being said has chimed. */
  let chimed = false;
  /** Whether the last shrink said was the first. */
  let afterFirst = false;

  const say = (moment: Moment, at: Whereabouts): void => {
    const { n, x, y } = isOutside(at) ? FIRST_ROOM : at;
    const { grain } = plantedTraits.room.at({ n, x, y });
    const line = lineFor(moment, n, grain);
    scape.play(utter(line, voiceOf('visitor', n), VOICE_RATE), VOICE_RATE);
  };

  return {
    phone,
    ears: pick(scape, 'speaker', 'outlet'),
    footfall: (cue) => {
      scape.cue(cue);
    },
    gift: (isSaid) => {
      if (!isSaid) chimed = false;
      // Waits for the first press, before which nothing is heard.
      else if (!chimed && scape.isHeard()) {
        chimed = true;
        scape.cue({ kind: 'gift' });
      }
    },
    body: (cues, at, nowMs, floor = null) => {
      const { sound: place, scale } = placeOf(at, floor);
      scape.setPlace(place, scale);
      for (const cue of cues) {
        const sound = soundOf(cue, place);
        if (sound !== null) scape.cue(sound);
        if (cue.cue === 'match') {
          if (cue.does === 'flares') struckAt = nowMs;
          if (cue.does === 'goes out' || cue.does === 'lands') struckAt = null;
        }
        if (cue.cue !== 'say') continue;
        const { moment } = cue;
        // The shrink right after the first is said as the second.
        say(moment === 'shrink' && afterFirst ? 'second-shrink' : moment, at);
        if (moment === 'first-shrink' || moment === 'shrink') {
          afterFirst = moment === 'first-shrink';
        }
      }
    },
    outside: (at, nowMs) => {
      if (isOutside(at)) {
        scape.submerge(false);
        phone.stop();
        lasting.stop();
        jukebox.hear(null);
        following.hear({ ...NO_BODIES, struckAt }, nowMs);
      }
      const tick = performance.now();
      if (tick - outsideRead < OUTSIDE_EVERY) return;
      outsideRead = tick;
      const { seconds } = clockAt(nowMs);
      scape.setOutside(heardFrom(SOUNDING_ISLAND, at, seconds), seconds);
    },
    rooms: (heard, bodies, world, pose, nowMs) => {
      const now = nowMs / 1000;
      for (const [key, began] of played) {
        if (now - began > KEY_SECONDS) played.delete(key);
      }
      for (const sound of heard) {
        const { room, cue, source, loudness, sinceEpoch } = sound;
        if (room.n !== pose.n) continue;
        const key = `${roomKey(room)}/${cue}/${String(sinceEpoch)}`;
        if (played.has(key)) continue;
        const at = {
          u: Number(room.x - pose.x) + source[0],
          v: Number(room.y - pose.y) + source[2],
        };
        played.set(key, sinceEpoch);
        const letGo = scape.cue(
          {
            kind: cue,
            seed: plantedWord(key),
            from: bearingOf(pose, pose.yaw, at),
            loud: loudness,
          },
          Math.max(0, now - sinceEpoch),
        );
        if (cue === 'ring' && letGo !== null) rings.set(roomKey(room), letGo);
      }
      const instant = { world, epochMs: nowMs, strolled };
      scape.submerge(waterIn(pose, settingAt, instant) > pose.eyeAbove);
      const told = scape.isHeard()
        ? [
            ...crying(pose, world.drawings, instant),
            ...creaturesLasting(pose, settingAt, instant),
          ]
        : [];
      jukebox.hear(musicHeard(pose, instant));
      lasting.hear(told, pose, now);
      following.hear(
        {
          beings: beingsHeard(pose, bodies),
          showers: showers(
            pose,
            bodies.map(({ at }) => at),
            now,
          ),
          struckAt,
        },
        nowMs,
      );
    },
    dispose: () => {
      phone.stop();
      lasting.stop();
      jukebox.dispose();
      following.dispose();
      canvas.removeEventListener('pointerdown', unlock);
      globalThis.removeEventListener('keydown', unlock);
      scape.dispose();
    },
  };
}
