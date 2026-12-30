import { pick } from '@/kernel/shared/lib/collections';

import {
  arrivedOn,
  DEEPEST_FLOOR,
  descend,
  offTo,
  type Pose,
} from '@/cube/entities/world';

import {
  type Acting,
  ajarOf,
  carriedThrough,
  caughtAt,
  type Cue,
  type Cued,
  doorAfter,
  EYE_HEIGHT,
  foundAfter,
  gazeOf,
  glimpse,
  type Holed,
  type InHand,
  type Input,
  isInSight,
  letGoOf,
  lighting,
  matchAfter,
  NO_CUES,
  noWalk,
  pinning,
  pinTo,
  type Player,
  pressedOpen,
  putTo,
  reachedFor,
  reachFor,
  RUN_SPEED,
  spanOf,
  standingAt,
  step,
  stillHeld,
  stridesIn,
  taking,
  thrownAfter,
  WALK_STRIDE,
  type Ways,
  type WithFound,
  type WithThrown,
} from '../../body';
import {
  type Aim,
  aimFor,
  type Around,
  NONE_AROUND,
  type Pressed,
  targetOf,
} from './aim';
import {
  dipAt,
  feetAt,
  hopAt,
  intoShaft,
  LAND_AT,
  LAND_SPEED,
  LANDING_TIME,
  onHole,
} from './fall';
import { scaleAt, SHRINK_TIME, SMALL } from './shrink';

/** `pose` standing on the floor below, straight under where it stood, as a body of that floor. */
const below = (pose: Pose): Pose => ({
  ...descend(pose),
  scale: 1,
  eyeAbove: EYE_HEIGHT,
});

function shrink(
  player: Acting<'shrinking'>,
  input: Input,
  dt: number,
  walls: Ways,
): Player {
  const { pose, act } = player;
  const { shrinkLook: look, actFor, yaw, elevation } = act;
  const t = actFor + dt;
  const span = spanOf(look);
  // The frame the look lets go on starts from the resting gaze, so no trace
  // of the look is left in it.
  const from = actFor < span ? { ...pose, yaw, elevation } : pose;
  const free = step(from, noWalk(input), dt, walls);
  const gaze =
    t < span
      ? gazeOf(glimpse(look, t), yaw, elevation)
      : pick(free, 'yaw', 'elevation');
  const { sayAt, moment } = look;
  const scale = scaleAt(t);
  const done = t >= Math.max(SHRINK_TIME, span);
  return {
    ...player,
    pose: {
      ...pose,
      ...gaze,
      scale,
      eyeAbove: EYE_HEIGHT * scale,
    },
    act: done ? null : { ...act, actFor: t },
    cues: actFor < sayAt && t >= sayAt ? [{ cue: 'say', moment }] : NO_CUES,
  };
}

function fall(
  player: Acting<'falling'>,
  input: Input,
  dt: number,
  walls: Ways,
): Player {
  const { pose, act } = player;
  const t = act.actFor + dt;
  const turned = step(pose, noWalk(input), dt, walls);
  if (t >= LAND_AT) {
    return {
      ...standingAt(below({ ...turned, ...act.to })),
      ...pick(player, 'match'),
      act: { act: 'landing', actFor: 0 },
      cues: [
        { cue: 'landing', speed: LAND_SPEED / SMALL },
        { cue: 'say', moment: 'landing' },
      ],
    };
  }
  return {
    ...player,
    pose: {
      ...turned,
      ...hopAt(act.from, act.to, t),
      eyeAbove: feetAt(t) + EYE_HEIGHT * pose.scale,
    },
    act: { ...act, actFor: t },
    cues: NO_CUES,
  };
}

/** How far `to` is from `from`, in `from`'s room sides, across rooms. */
const walked = (from: Pose, to: Pose): number => Math.hypot(...offTo(from, to));

/** A body on its feet `dt` seconds on: walking, its footfalls, a hop into a hole. */
function walk(
  player: Player,
  input: Input,
  dt: number,
  walls: Ways,
  here: Holed | null,
): Player {
  const { pose, act } = player;
  const stepped = step(pose, input, dt, walls);
  const t = (act?.actFor ?? 0) + dt;
  const landing = act !== null && t < LANDING_TIME;
  const moved: Pose = landing
    ? { ...stepped, eyeAbove: EYE_HEIGHT * (1 - dipAt(t)) }
    : stepped;
  const went = walked(pose, moved) / pose.scale;
  const strode = player.strode + went;
  const stride = WALK_STRIDE * stridesIn(input);
  const footfall = strode >= stride && dt > 0;
  const steps: readonly Cue[] = footfall
    ? [{ cue: 'step', strength: Math.min(1, went / dt / RUN_SPEED) }]
    : NO_CUES;
  const walking = {
    ...player,
    pose: moved,
    strode: footfall ? strode % stride : strode,
  };
  if (landing) {
    return { ...walking, act: { act: 'landing', actFor: t }, cues: steps };
  }
  if (moved.scale < 1 && here !== null && onHole(moved, here.quarter)) {
    const from = pick(moved, 'u', 'v');
    return {
      ...walking,
      act: {
        act: 'falling',
        actFor: 0,
        from,
        to: intoShaft(from, here.quarter),
      },
      cues: [...steps, { cue: 'jump' }],
    };
  }
  return { ...walking, act: null, cues: steps };
}

/**
 * Whether the hands of `player`, busy with a find, have a press to answer
 * instead: any that does something, `aim` being what the hand's answers.
 */
const isCalledAway = (
  { act, match }: Player,
  { fire, view, match: order }: Input,
  aim: Aim | null,
): boolean =>
  act !== null ||
  aim !== null ||
  ((fire || view) && match !== null) ||
  (order !== null && order !== 'denied');

/**
 * What the hands have by the end of a frame `dt` seconds long that made of
 * `player` one that has `acted`: a find they have just set out for, `aim`'s, or
 * what they had, unless they are called away from it. A sheet or a pen of the
 * player's own comes out only while the body stands, and a sheet stays out while
 * it is being pinned up.
 */
function findingAfter(
  player: Player,
  acted: Player,
  input: Input,
  dt: number,
  aim: Aim | null,
): Cued & WithFound {
  const { act, found } = player;
  const isPinning =
    act?.act === 'pinning' || (act === null && acted.act?.act === 'pinning');
  if (isPinning) {
    const heard = { told: null, spread: null, penSeen: null, isPinning };
    return foundAfter(acted.found, heard, dt);
  }
  const isReaching = act === null && aim?.at === 'find';
  return foundAfter(
    isReaching
      ? reachedFor(aim.find)
      : isCalledAway(player, input, aim)
        ? null
        : found,
    {
      // What is told in the frame of the press is of another question.
      told: isReaching ? null : input.told,
      spread: act === null ? input.spread : null,
      penSeen: act === null ? input.penSeen : null,
      isPinning,
    },
    dt,
  );
}

function played(
  player: Player,
  input: Input,
  dt: number,
  walls: Ways,
  here: Holed | null,
  { aim, target }: Pressed,
): Player {
  const { pose, act } = player;
  if (act?.act === 'taking') return taking({ ...player, act }, input, dt);
  if (act?.act === 'lighting') return lighting({ ...player, act }, input, dt);
  if (act?.act === 'pinning') return pinning({ ...player, act }, input, dt);
  if (act?.act === 'shrinking') {
    return shrink({ ...player, act }, input, dt, walls);
  }
  if (act?.act === 'falling') return fall({ ...player, act }, input, dt, walls);
  if (
    act === null &&
    input.goTo !== null &&
    input.goTo >= 1 &&
    input.goTo <= DEEPEST_FLOOR
  ) {
    return standingAt({
      ...arrivedOn(input.goTo),
      ...pick(pose, 'yaw', 'elevation'),
    });
  }
  if (act === null && aim?.at === 'pill' && here !== null) {
    return taking(reachFor(player, here), input, dt);
  }
  if (act === null && target !== null) {
    return lighting(putTo(player, target), input, dt);
  }
  if (act === null && input.pin !== null) {
    return pinning(pinTo(player, input.pin), input, dt);
  }
  return walk(player, input, dt, walls, here);
}

/**
 * `player` with its pill back on its shelf once it has swallowed it and the
 * shelf, `here`'s, is out of its sight: the world keeps a pill for whoever
 * comes next, and it never appears before an eye that is looking.
 */
function restocked(player: Player, here: Holed | null): Player {
  const { pose, act, pill } = player;
  if (pill === null || act?.act === 'taking') return player;
  return here !== null && isInSight(pose, here.shelf)
    ? player
    : { ...player, pill: null };
}

/** The match `player` has thrown, `dt` seconds on, `letGo` being the one their fingers let go of just now. */
const flownOn = (
  { pose, thrown }: Player,
  letGo: InHand | null,
  dt: number,
  walls: Ways,
  here: Holed | null,
): Cued & WithThrown =>
  letGo === null
    ? thrownAfter(thrown, dt)
    : {
        thrown: letGoOf(letGo, pose, walls, here?.quarter ?? null),
        cues: NO_CUES,
      };

/**
 * `was` after `dt` seconds of `input` among `walls`, `here` being its
 * room's hole and shelf (null where it has none, or none known yet) and
 * `around` what else its room offers the hand.
 *
 * A press of the hand answers one thing, `aimFor`'s: a pill, a find, a door,
 * or anything else, which is the page's to answer. A whole body using a
 * pill it can take reaches for it, and what follows is `taking`'s; the pill
 * swallowed, it shrinks where it stands, to `SMALL` over `SHRINK_TIME`, its
 * feet rooted and its gaze the look's while that lasts. Its shelf has a pill
 * again as soon as it looks away from it. Shrunk, it walks its floor at its
 * own size; walking onto any hole it hops in, falls `DROP` and lands a whole
 * body of the floor below, its knees giving for `LANDING_TIME`. A whole body
 * walks over a hole. A standing body that asks to go to a floor the cube has
 * arrives on it that same frame, as `arrivedOn` has it, keeping its gaze.
 *
 * A standing body using the hand on a closed door opens it, and it swings
 * away from the body and shuts once it is out of reach, or once its wall
 * stops being a door; while open, its wall stands only either side of the
 * doorway, and its leaf where it has swung to. The one `walls.pushed` has open
 * is the body's to hold as soon as it is in the doorway, no hand needed. A step
 * through a door that `walls.beyond` leads elsewhere ends through the door it
 * leads to, that door open behind the body in its place.
 *
 * A find is `foundAfter`'s: the body walks on while a hand takes it, looks it
 * over and pockets it. Any other press the hands answer cuts that short, the
 * find in the pocket from then. A sheet of the player's own is held open for as
 * long as `input.spread` has it, and one told to be pinned goes up on its wall
 * as `pinning` has it.
 *
 * A match in the hands is `matchAfter`'s, and walks along, as a look at its
 * box does, cut short as a find's is. Firing strikes it, and by `targetOf`'s
 * mannequin puts it to them, `lighting`. One the hand lets go of flies on from
 * there as `thrownAfter` has it, whatever the body does.
 */
export function play(
  was: Player,
  input: Input,
  dt: number,
  walls: Ways,
  here: Holed | null,
  around: Around = NONE_AROUND,
): Player {
  const { isDoor, beyond, pushed = null } = walls;
  const held = caughtAt(was.pose, was.door, pushed);
  const player = { ...was, door: stillHeld(held, isDoor) };
  const { pose, act, door } = player;
  const aim = input.use
    ? aimFor(player, { ...around, shelf: here?.shelf ?? null, isDoor })
    : null;
  const target = input.fire ? targetOf(player, around) : null;
  const ways = { ...walls, ajar: ajarOf(door) };
  const pressed = { aim, target };
  const acted = restocked(played(player, input, dt, ways, here, pressed), here);
  const doing = acted.act?.act;
  const finding = findingAfter(player, acted, input, dt, aim);
  const inHand = matchAfter(acted.match, input, dt, {
    busy: act !== null,
    tucked:
      finding.found !== null || doing === 'taking' || doing === 'shrinking',
    isLighting: act?.act === 'lighting',
    isCalled: aim !== null,
  });
  const flying = flownOn(acted, inHand.letGo, dt, ways, here);
  const moved = {
    ...acted,
    ...pick(inHand, 'match'),
    ...pick(finding, 'found'),
    ...pick(flying, 'thrown'),
    cues: [...acted.cues, ...finding.cues, ...inHand.cues, ...flying.cues],
  };
  const through = carriedThrough(pose, moved.pose, moved.door, beyond);
  const next = through === null ? moved : { ...moved, ...through };
  const standing = act === null && next.act === null;
  const opened =
    standing && aim?.at === 'door' ? pressedOpen(aim.door, pushed) : null;
  return { ...next, door: doorAfter(next.door, next.pose, opened, dt) };
}
