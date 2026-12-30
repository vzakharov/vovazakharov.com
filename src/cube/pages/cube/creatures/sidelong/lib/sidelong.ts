import { pick } from '@/kernel/shared/lib/collections';

import { lerp, ramp, smooth, smoothstep } from '@/scene/shared/lib/ease';

import {
  dot,
  plus,
  SHEET_SIZE,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';
import { CLIMBS } from '@/cube/features/creatures';
import {
  about,
  NOTHING,
  type RoomSound,
  shown,
} from '@/cube/features/happenings';

import type { CreatureAct, NightScene } from '../../scene';
import {
  drawnOut,
  type Footed,
  HIP_HEIGHT,
  PIXEL_OUT,
  type Reach,
} from './body';
import { type Manner, mannerOf, type Noise, noisesOf } from './doings';
import { FOOT_OF_IT, PICTURE } from './drawn';
import { feetOffGround, standingFeet, through, walking } from './gait';
import {
  type Frame,
  heldOver,
  midway,
  standingAt,
  turnedFrame,
} from './ground';
import { type Beat, LANDING, nightOf } from './night';

/**
 * How it gets down from its sheet, a pan and a cistern being under that: it
 * hangs on the tiles, crouches, springs, and lands on the stall's floor. Back
 * up it crouches, springs and holds on. In seconds.
 */
const DOWN = { hangs: 3.6, crouches: 0.7, springs: 0.9, lands: 1 } as const;
const BACK = { crouches: 0.8, springs: 0.9, holds: 0.6 } as const;
const GETS_DOWN = DOWN.hangs + DOWN.crouches + DOWN.springs + DOWN.lands;
const GETS_BACK = BACK.crouches + BACK.springs + BACK.holds;

/** It as it is put together at an instant: its ground, its feet, and how it holds itself over them. */
type Standing = Footed & { ground: Frame; holding: Manner };

const REST: Reach = { target: [0, 0, 0], by: 0 };

/** Straight out of the tiles at the middle of the sheet, its crown up. */
const onTiles = ({ spot }: NightScene): Frame => {
  const { at, facing, hungAt } = spot;
  const up: Vec3 = [facing.u, 0, facing.v];
  return {
    at: [at.u, hungAt, at.v],
    rightwards: UP,
    upwards: up,
    facewards: [facing.v, 0, -facing.u],
  };
};

/** How far off the paper it is, of 1. */
const offPaperIn = ({ creature, climbedFor }: NightScene): number =>
  climbedFor / creature.climbTakes;

/** Coming off the paper, or back onto it: from flat in the sheet's middle, as it is drawn, to standing out of the wall, whole. */
function comingOff(scene: NightScene): Standing {
  const { sinceDusk: since } = scene;
  const out = offPaperIn(scene);
  const tiles = onTiles(scene);
  const onPaper = SHEET_SIZE.long / (PICTURE.tall * PIXEL_OUT);
  const grown = smooth(ramp(out, 0.3, 1));
  // It is round before it is whole: there is a door open beside it.
  const round = smooth(ramp(out, 0.18, 0.68));
  const scale = lerp(onPaper, 1, grown);
  const deep = lerp(0.03, 1, smooth(ramp(out, 0.02, 0.5)));
  const axis = times(
    plus(plus(tiles.rightwards, tiles.upwards), tiles.facewards),
    1 / Math.sqrt(3),
  );
  // The picture's feet are as far under the sheet's middle as they are drawn.
  const drawnAt = plus(
    plus(tiles.at, times(tiles.upwards, 0.0025)),
    times(UP, -(FOOT_OF_IT[1] - PICTURE.middle[1]) * PIXEL_OUT * onPaper),
  );
  // Clear of the tiles while it thickens and starts to turn.
  const off = 0.007 * smooth(ramp(out, 0.05, 0.28)) * (1 - grown);
  const at = plus(
    midway(drawnAt, tiles.at, grown, times(tiles.upwards, 0.075)),
    times(tiles.upwards, off),
  );
  const ground = turnedFrame(
    tiles,
    at,
    about(axis, (-2 * Math.PI * (1 - round)) / 3),
  );
  const settled = smooth(ramp(out, 0.7, 1));
  const stirs = 4 * out * (1 - out);
  const push = (way: number): Reach => ({
    target: [
      545 + way * (430 + 60 * Math.sin(since * 1.7 + way)),
      1100 + 90 * Math.sin(since * 1.3 + 2 * way),
      40,
    ],
    by: stirs,
  });
  return {
    ground,
    feet: feetOffGround(ground, { scale, deep, settled, tucked: 0 }),
    holding: {
      left: push(-1),
      right: push(1),
      flutter: 0.5 * stirs * Math.sin(since * 2.9),
      breath: 0.05 * stirs * Math.sin(since * 2.1),
    },
    bigness: scale,
    solidity: deep,
  };
}

/** In the air between the tiles, at 0, and its stall's floor, at 1. */
function springing(scene: NightScene, share: number): Standing {
  const [tiles, floor] = [onTiles(scene), standingAt(LANDING)];
  const at = midway(
    tiles.at,
    floor.at,
    share,
    plus(times(tiles.upwards, 0.03), times(UP, 0.05)),
  );
  const ground = turnedFrame(
    tiles,
    at,
    about(tiles.facewards, (-Math.PI / 2) * share),
  );
  const inAir = Math.sin(Math.PI * share);
  return {
    ground,
    feet: feetOffGround(ground, {
      scale: 1,
      deep: 1,
      settled: 1,
      tucked: inAir,
    }),
    holding: {
      left: { target: [150, 700, 100], by: inAir },
      right: { target: [960, 640, 100], by: inAir },
      flutter: 0.4 * inAir,
    },
    bigness: 1,
    solidity: 1,
  };
}

/** Down between two springs of its legs, `t` seconds into `lasts` of them. */
const crouched = (t: number, lasts: number): Manner => ({
  raisedBy: -0.03 * Math.sin(Math.PI * smooth(ramp(t, 0, lasts))),
});

/** How it holds itself on its way: feeling before it with a foot, since it goes crown first and sees little; or, its head up, with a swing. */
function striding(beat: Beat, steps: number, share: number): Manner {
  const going = Math.min(1, 6 * share, 6 * (1 - share));
  const swing = Math.sin(2 * Math.PI * steps);
  const jaunty = beat.isContent ? 1 : 0;
  const manner: Manner = {
    raisedBy: going * (0.003 + 0.004 * jaunty) * Math.cos(4 * Math.PI * steps),
    rolledBy: going * 0.045 * swing,
    twistedBy: going * 0.05 * Math.cos(2 * Math.PI * steps),
    flutter: going * 0.12 * Math.sin(2 * Math.PI * steps - 0.8),
    right: {
      target: [1010 + 40 * swing, 900 - 110 * jaunty, 170 + 70 * swing],
      by: 0.8 * going,
    },
    left: { target: [230, 1060, 110 - 90 * swing], by: 0.7 * going },
  };
  return beat.isUp
    ? {
        ...manner,
        neck: 1,
        undone: 1,
        grinning: 1,
        faceTurn: 0.35 * going * Math.sin(steps),
      }
    : manner;
}

/** On its own feet, `t` seconds into a stretch of its night. */
function onItsFeet(beat: Beat, t: number): Standing {
  if ('track' in beat) {
    const share = through(t, beat.spans);
    const { stance, feet, steps } = walking(beat.track, share);
    return {
      ground: standingAt(stance),
      feet,
      holding: striding(beat, steps, share),
      bigness: 1,
      solidity: 1,
    };
  }
  const { stood: stance, doing, spans: lasts, luck: chance } = beat;
  return {
    ground: standingAt(stance),
    feet: standingFeet(stance),
    holding: mannerOf(doing, {
      secondsIn: t,
      secondsLong: lasts,
      itsChance: chance,
    }),
    bigness: 1,
    solidity: 1,
  };
}

/** The night's length, whatever the instant it is asked at rounds it to. */
const lengthOf = ({ sinceDusk: since, untilDawn: left }: NightScene): number =>
  Math.round((since + left) * 100) / 100;

/** What of the night is spent on its feet: from landing in its stall to springing out of it. */
export const afootIn = (scene: NightScene) => ({
  from: scene.creature.climbTakes + GETS_DOWN,
  to: lengthOf(scene) - scene.creature.climbTakes - GETS_BACK,
});

/** The stretch of its night it is in, null while it is on or by the wall its sheet hangs on. */
export function beatOf(scene: NightScene): Beat | null {
  const { from, to } = afootIn(scene);
  const { sinceDusk: since } = scene;
  if (since < from || since >= to) return null;
  return (
    nightOf(scene, from, to).findLast((beat) => beat.beginsAt <= since) ?? null
  );
}

function standingOf(scene: NightScene, beat: Beat | null): Standing {
  const { sinceDusk: since, climbedFor, creature } = scene;
  const { climbTakes } = creature;
  if (beat !== null) return onItsFeet(beat, since - beat.beginsAt);
  if (climbedFor < climbTakes) return comingOff(scene);
  const { from, to } = afootIn(scene);
  if (since < from) {
    const t = since - climbTakes;
    const springs = DOWN.hangs + DOWN.crouches;
    const lands = springs + DOWN.springs;
    if (t >= lands) {
      const down = springing(scene, 1);
      return { ...down, holding: crouched(t - lands, DOWN.lands) };
    }
    const hung = springing(scene, smooth(ramp(t, springs, lands)));
    return t >= springs
      ? hung
      : {
          ...hung,
          holding: {
            ...crouched(t - DOWN.hangs, DOWN.crouches),
            // Its first look at a world the right way up.
            faceTurn: 0.6 * Math.sin(2 * Math.PI * ramp(t, 0.3, DOWN.hangs)),
          },
        };
  }
  const t = since - to;
  const share = smooth(ramp(t, BACK.crouches, BACK.crouches + BACK.springs));
  const back = springing(scene, 1 - share);
  return t < BACK.crouches
    ? { ...back, holding: crouched(t, BACK.crouches) }
    : back;
}

/** Seconds a sound of its goes on being told of, as long as any may last. */
const HEARD_FOR = 1.6;

/** What is heard of it at an instant. */
function soundsOf(
  scene: NightScene,
  beat: Beat | null,
  source: Vec3,
): RoomSound[] {
  const { sinceDusk: since, epochMs, creature } = scene;
  const { from, to } = afootIn(scene);
  const total = to + GETS_BACK + creature.climbTakes;
  const noises: Noise[] = [
    // Paper, as it works itself off its sheet and back on.
    ...[3, 8, 13, 18].flatMap((after): Noise[] => [
      { as: 'rustle', loudness: 0.2, comesAt: after },
      { as: 'rustle', loudness: 0.2, comesAt: total - after - 1 },
    ]),
    { as: 'thud', loudness: 0.35, comesAt: from - DOWN.lands },
    { as: 'thud', loudness: 0.25, comesAt: to + BACK.crouches + BACK.springs },
    ...(beat === null || 'track' in beat
      ? []
      : noisesOf(beat.doing, beat.spans).map((noise) => ({
          ...noise,
          comesAt: beat.beginsAt + noise.comesAt,
        }))),
  ];
  return noises
    .filter(({ comesAt: after }) => since >= after && since < after + HEARD_FOR)
    .map(({ as: cue, loudness, comesAt: after }) => ({
      cue,
      loudness,
      source,
      // The same second however the instant it is asked at is rounded.
      sinceEpoch: Math.round((epochMs / 1000 - since + after) * 10) / 10,
    }));
}

/** How far its eyes stay open for the rest of a night it has stood its head up in, however that lies. */
const STAYS_OPEN = 0.3;

/**
 * Six legs, a box and a tied sack with its neck folded in it, so that its face
 * lies on its side and so does the world to it. On the floor it squints and goes
 * by feel, crown first; where that meets the wall it walks up it, and there the
 * world is upright.
 */
export const sidelong: CreatureAct = (scene) => {
  const { climbedFor, sinceDusk: since, setting } = scene;
  if (climbedFor <= 0) return NOTHING;
  const beat = beatOf(scene);
  const {
    ground,
    feet,
    holding: manner,
    bigness: scale,
    solidity: deep,
  } = standingOf(scene, beat);
  const {
    neck = 0,
    nodding = 0,
    faceTurn: turned = 0,
    glancing: glance = 0,
    grinning = 0,
    closed = 0,
    undone = 0,
    breath = 0,
    flutter = 0,
    left = REST,
    right = REST,
  } = manner;
  const body = heldOver(ground, HIP_HEIGHT * scale, {
    raisedBy: 0,
    sidewaysBy: 0,
    forwardsBy: 0,
    rolledBy: 0,
    bowedBy: 0,
    twistedBy: 0,
    ...manner,
  });
  const way = (Math.PI / 2) * (1 - neck) + nodding;
  const crown = plus(
    times(body.rightwards, Math.sin(way)),
    times(body.upwards, Math.cos(way)),
  );
  const upright = smoothstep(0.5, 0.92, dot(crown, UP));
  // A blink now and then, at no even pace.
  const blinks = [4.7, 7.9].some((every) => since % every < 0.16) ? 0.9 : 0;
  const quads = drawnOut({
    ...pick(setting, 'room'),
    body,
    bigness: scale,
    solidity: deep,
    feet,
    arms: {
      'left-arm': left,
      'right-arm': right,
    },
    mien: {
      neck,
      nodding,
      faceTurn: turned,
      glancing: glance,
      grinning,
      closed: Math.max(blinks * upright, closed),
      wideEyed: Math.max(upright, beat?.isContent === true ? STAYS_OPEN : 0),
    },
    undone,
    puffed: breath + 0.008 * Math.sin(since * 1.4),
    fluttering: flutter + 0.03 * Math.sin(since * 0.9),
  });
  return shown(quads, soundsOf(scene, beat, body.at));
};
