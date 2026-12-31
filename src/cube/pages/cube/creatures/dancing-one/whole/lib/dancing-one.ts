import { clamp01 } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Quad } from '@/cube/entities/world';
import { stayAt } from '@/cube/features/creatures';
import { NOTHING, type RoomSound, shown } from '@/cube/features/happenings';
import type { Song } from '@/cube/widgets/jukebox';

import {
  atHome,
  type CreatureAct,
  type NightScene,
  type OutAllNight,
  secondOf,
  soundingAt,
} from '../../../scene';
import { climbing } from '../../climb';
import { type Body, bodyQuads, type Feet, feetQuads } from '../../figure';
import { dancersNight, type Night, partAt } from '../../night';
import { diceOf, type Struck, TAP_EVERY } from '../../numbers';
import { dancedAt, homeIn, placedIn, type Round, type Walk } from '../../round';
import type { Afoot } from './afoot';
import { bodyAfoot, feetAfoot } from './gait';

const blinks = rollWith(
  roll.over(roll.key({ nth: roll.int }), roll.uniform(0.2, 0.8)),
  (path) => pathHash('0')(`cube/creatures/dancing-one/blink/${path}`),
);

/** A blink every so often, by the second since the night fell: 1 with its eyes shut. */
function blinking(since: number): number {
  const nth = Math.floor(since / 4);
  const off = Math.abs(since - 4 * (nth + blinks.at({ nth })));
  return clamp01(1.6 - off / 0.08);
}

/** Seconds a stroke goes on being told of. */
const RINGS_FOR = 0.6;

/** Those of `struck` that sound at an instant, each at a second of the night. */
const struckNow = (struck: readonly Struck[], now: NightScene): RoomSound[] =>
  struck
    .filter(
      ({ landsAt }) =>
        now.sinceDusk >= landsAt && now.sinceDusk < landsAt + RINGS_FOR,
    )
    .map(({ landsAt, cue, loudness, source }) => ({
      cue,
      source,
      loudness: Math.min(1, loudness),
      sinceEpoch: secondOf(now, landsAt),
    }));

/** Out of their paper, or back into it; nothing where that is too far off to be drawn. */
function climbedIn(scene: NightScene, { beats }: Night) {
  const { sinceDusk: since } = scene;
  const home = atHome(scene);
  if (home === null) return NOTHING;
  const { setting, spot, fitted } = home;
  const { room } = setting;
  const { pan } = fitted;
  const { body, feet, struck, cries } = climbing({
    ...scene,
    spot,
    pan,
    home: homeIn(setting, spot),
    beats,
  });
  const { u, up, v } = body.held;
  return shown(
    [
      ...bodyQuads(room, body.held, blinking(since), body.grown),
      ...feetQuads(room, feet.held, feet.grown),
    ],
    [...struckNow(struck, scene), ...soundingAt(cries, scene, [u, up, v])],
  );
}

/** The way they are on when they are on none, for whoever asks what a foot adds to its step. */
const ON_THE_WAY = 90_000;

/** What of them is in the room each is in by then, the feet first through every door. */
function aboutIn(scene: NightScene, whole: Night) {
  const { stays, sinceDusk: t, untilDawn, night, settingOf } = scene;
  const { beats, lags, roundOf } = whole;
  const now = { sinceDusk: t, beats };
  /** A way of theirs by now, over one floor for both, or they would not agree on what is danced where. */
  const afoot = (walk: Walk, { floors }: Round): Afoot => ({
    walk,
    now,
    night,
    nightLasts: t + untilDawn,
    floor: floors.body,
    throws: diceOf(night, ON_THE_WAY),
  });
  /** The part of the stay one of them is on, who is so many seconds behind. */
  const at = (behind: number) => {
    const stay = stayAt(stays, t - behind);
    const setting = settingOf(stay.room);
    if (setting === null) return null;
    const round = roundOf(stay, setting);
    return { setting, round, part: partAt(round, t) };
  };
  const quads: Quad[] = [];
  let struck: readonly Struck[] = [];
  const [led, follows] = [at(0), at(lags)];
  /** Both as a number has them at this instant. */
  const danced = (found: NonNullable<typeof led>) => {
    const { part } = found;
    if (part.does !== 'number') return null;
    const beat = beats.at(t) - part.onBeat;
    return placedIn(part.where, dancedAt(part.danced, beat));
  };
  if (led !== null) {
    const { part, setting, round } = led;
    const number = danced(led);
    let feet: Feet;
    if (part.does === 'walk') {
      ({ feet, struck } = feetAfoot(afoot(part, round)));
    } else {
      if (number === null) throw new Error('A number of nothing');
      ({ feet } = number);
      struck = number.struck.map((stroke) => ({
        ...stroke,
        landsAt: beats.of(part.onBeat + stroke.landsAt / TAP_EVERY),
      }));
    }
    quads.push(...feetQuads(setting.room, feet));
  }
  if (follows !== null) {
    const { part, setting, round } = follows;
    const number = danced(follows);
    let body: Body;
    if (part.does === 'walk') {
      body = bodyAfoot(afoot(part, round));
    } else {
      if (number === null) throw new Error('A number of nothing');
      ({ body } = number);
    }
    quads.push(...bodyQuads(setting.room, body, blinking(t)));
  }
  return shown(quads, struckNow(struck, scene));
}

/** The songs they dance to in a night, wherever that is. */
export const dancedTo = ({
  creature,
  night,
  stays,
}: OutAllNight): readonly Song[] => dancersNight(creature, night, stays).songs;

/**
 * The Dancing One: one who cannot, its feet having been drawn over its head for
 * want of paper under it, and the feet, who can.
 */
export const dancingOne: CreatureAct = (scene) => {
  const { creature, night, stays, climbedFor } = scene;
  if (climbedFor <= 0) return NOTHING;
  const whole = dancersNight(creature, night, stays);
  return climbedFor < creature.climbTakes
    ? climbedIn(scene, whole)
    : aboutIn(scene, whole);
};
