import { pick } from '@/kernel/shared/lib/collections';

import { smoothstep } from '@/scene/shared/lib/ease';

import { dot, plus, type Setting, times, UP } from '@/cube/entities/world';
import { stayAt } from '@/cube/features/creatures';
import { fittedIn } from '@/cube/features/decor';
import { NOTHING, shown } from '@/cube/features/happenings';

import {
  atHome,
  type CreatureAct,
  type Cried,
  type NightScene,
  soundingAt,
} from '../../../scene';
import { mannerOf, noisesOf } from '../../acts';
import {
  drawnOut,
  heldOver,
  HIP_HEIGHT,
  type Peeling,
  type Reach,
} from '../../figure';
import {
  type Headed,
  landsOffIn,
  type Round,
  sidelongsNight,
  stretchAt,
} from '../../night';
import { perchedAt } from '../../surfaces';
import { climbHeard, climbing, peelingBy } from './climb';
import { onItsWay, type Stood } from './holding';

const REST: Reach = { target: [0, 0, 0], by: 0 };

/** Climbing out of its paper, or back in; null all the time between, and where that is too far off. */
function climbingIn(scene: NightScene): Seen | null {
  const { climbedFor, creature } = scene;
  if (climbedFor >= creature.climbTakes) return null;
  const home = atHome(scene);
  const fitted = home && fittedIn(home.setting);
  if (home === null || fitted === null) return null;
  const { spot } = home;
  const climb = { ...scene, spot, landsOff: landsOffIn(fitted) };
  return [climbing(climb), peelingBy(climb)];
}

/** As big and as deep as it is out of its paper. */
const WHOLE = { bigness: 1, solidity: 1 };

/** On its own feet, going about a round. */
function aboutIn(round: Round, since: number): Stood {
  const stretch = stretchAt(round, since);
  if (stretch.does === 'go') {
    const going = stretch.dash.at(since - stretch.from);
    return {
      ...pick(going, 'ground', 'feet'),
      holding: onItsWay({ ...going, ...pick(stretch, 'isUp') }, since),
      ...WHOLE,
    };
  }
  const { doing, where, luck, from, to } = stretch;
  return {
    ...perchedAt(where),
    holding: mannerOf(doing, {
      secondsIn: since - from,
      secondsLong: to - from,
      itsChance: luck,
    }),
    ...WHOLE,
  };
}

/** Seconds from one hearing of its feet to the next, while it goes. */
const PATTERS = 0.42;

/** What is heard of a round: its feet, and what it does. */
const roundHeard = (round: Round): Cried[] =>
  round.flatMap((stretch): Cried[] => {
    if (stretch.does === 'do') {
      const { doing, from, to } = stretch;
      return noisesOf(doing, to - from).map(
        ({ as: cue, loudness, comesAt }) => [cue, from + comesAt, loudness],
      );
    }
    const { dash, from, isUp } = stretch;
    const loud = isUp ? 0.14 : 0.3;
    return dash.spurts.flatMap(({ from: sets, to: stops }) =>
      Array.from(
        { length: Math.max(1, Math.round((stops - sets) / PATTERS)) },
        (_, nth): Cried => ['patter', from + sets + nth * PATTERS, loud],
      ),
    );
  });

/** How far its eyes stay open for the rest of a night it has stood its head up in, however that lies. */
const STAYS_OPEN = 0.3;

/** It in one piece, and as it comes off its paper while that is not all of it. */
type Seen = readonly [stood: Stood, peeling: Peeling | null];

/** It as it is seen in the room it is in, and where what is heard of it comes from. */
function shownIn(
  { room }: Setting,
  [stood, peeling]: Seen,
  { isContent }: Headed,
  since: number,
) {
  const { ground, holding: manner, ...footed } = stood;
  const {
    neck = 0,
    nodding = 0,
    faceTurn = 0,
    glancing = 0,
    grinning = 0,
    closed = 0,
    undone = 0,
    breath = 0,
    flutter = 0,
    left = REST,
    right = REST,
  } = manner;
  const body = heldOver(ground, HIP_HEIGHT * footed.bigness, manner);
  const way = (Math.PI / 2) * (1 - neck) + nodding;
  const crown = plus(
    times(body.rightwards, Math.sin(way)),
    times(body.upwards, Math.cos(way)),
  );
  const upright = smoothstep(0.5, 0.92, dot(crown, UP));
  // A blink now and then, at no even pace.
  const blinks = [4.7, 7.9].some((every) => since % every < 0.16) ? 0.9 : 0;
  const quads = drawnOut(
    {
      ...footed,
      room,
      body,
      arms: { 'left-arm': left, 'right-arm': right },
      mien: {
        neck,
        nodding,
        faceTurn,
        glancing,
        grinning,
        closed: Math.max(blinks * upright, closed),
        wideEyed: Math.max(upright, isContent ? STAYS_OPEN : 0),
      },
      undone,
      puffed: breath + 0.008 * Math.sin(since * 1.4),
      fluttering: flutter + 0.03 * Math.sin(since * 0.9),
    },
    peeling,
  );
  return { quads, source: body.at };
}

/**
 * Six legs, a box and a tied sack with its neck folded in it, so that its face
 * lies on its side and so does the world to it. It goes by feel, crown first and
 * in dashes, up the walls and over the ceilings; upright on a wall, it has the
 * world upright too.
 */
export const sidelong: CreatureAct = (scene) => {
  const { creature, night, stays, climbedFor } = scene;
  const { sinceDusk: since, untilDawn: left } = scene;
  if (climbedFor <= 0) return NOTHING;
  const stay = stayAt(stays, since);
  const setting = scene.settingOf(stay.room);
  if (setting === null) return NOTHING;
  const round = sidelongsNight(creature, night, stays).roundOf(stay, setting);
  const { quads, source } = shownIn(
    setting,
    climbingIn(scene) ?? [aboutIn(round, since), null],
    stretchAt(round, since),
    since,
  );
  const isHome = stay.enters === null || stay.leaves === null;
  const cries = [
    ...roundHeard(round),
    ...(isHome ? climbHeard(creature, since + left) : []),
  ];
  return shown(quads, soundingAt(cries, scene, source));
};
