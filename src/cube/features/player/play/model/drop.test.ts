import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  doorwayMiddle,
  type Footing,
  fromOtherSide,
  groundAt,
  type InRoom,
  LEVEL_FLOOR,
  type Room,
  roomBeyond,
  roomKey,
  type Segment,
  wallsAround,
} from '@/cube/entities/world';
import { cellsFrom, METRO_FLOOR } from '@/cube/entities/world/index.test-only';

import { plantedWalls } from '../../body';
import {
  BODY_RADIUS,
  EYE_HEIGHT,
  isStanding,
  type Player,
  standingAt,
  STILL,
  type Ways,
} from '../../body/index.test-only';
import { landSpeed } from './fall';
import { play } from './play';
import { ahead, allOpen, FRAME, holed, room, small } from './play.test-kit';
import { SMALL } from './shrink';

const BED = -0.2;
const [EDGE, FAR_EDGE] = [0.5, 1];

const at = (u: number, v: number): InRoom => ({ u, v });
const line = (u: number): Segment => ({ a: at(u, 0), b: at(u, 1) });
const strip = (from: number, to: number) => [
  at(from, 0),
  at(to, 0),
  at(to, 1),
  at(from, 1),
];

/** A room whose eastern half is a track's bed, a platform on either side of it. */
const PLATFORM: Footing = {
  ...LEVEL_FLOOR,
  raised: [strip(0, EDGE)],
  sunk: [strip(EDGE, FAR_EDGE)],
  edges: [line(EDGE), line(FAR_EDGE)],
  ledges: [line(EDGE), line(FAR_EDGE)],
};

const ways: Ways = {
  ...allOpen,
  footingOf: (one) => (one.x === room.x ? PLATFORM : LEVEL_FLOOR),
};

const standingOn = (u: number, yaw = 0): Player =>
  standingAt({
    ...room,
    u,
    v: 0.5,
    yaw,
    elevation: 0,
    scale: 1,
    eyeAbove: EYE_HEIGHT + groundAt(ways, { ...room, u, v: 0.5 }),
  });

/** Every frame of a walk ahead from `start`, as many as `until` lets there be. */
function walked(
  start: Player,
  walls: Ways,
  until: (player: Player) => boolean,
  here: typeof holed | null = null,
  frames = 600,
): Player[] {
  const out = [start];
  let last = start;
  while (!until(last) && out.length < frames) {
    last = play(last, ahead, FRAME, walls, here);
    out.push(last);
  }
  return out;
}

const feetOf = ({ pose }: Player): number =>
  pose.eyeAbove - EYE_HEIGHT * pose.scale;

describe('play, a platform’s edge', () => {
  it('drops a body that walks off it, faster and faster, and lands it on the bed', () => {
    const played = walked(
      standingOn(0.3),
      ways,
      (player) => player.pose.u > EDGE && isStanding(player),
    );
    const dropping = played.filter(({ act }) => act?.act === 'dropping');
    const falls = dropping.map((player) => feetOf(player));
    assert.ok(falls.length > 5);
    for (const [nth, feet] of falls.entries()) {
      assert.ok(feet > BED && feet <= 0);
      const [before, sooner] = [falls[nth - 1], falls[nth - 2]];
      if (before === undefined || sooner === undefined) continue;
      assert.ok(before - feet > sooner - before, 'gathers speed');
    }
    const landed = played.find(({ act }) => act?.act === 'landing');
    assert.ok(landed);
    const [cue] = landed.cues;
    assert.ok(cue?.cue === 'landing');
    const metres = cue.speed * 5;
    assert.ok(metres > 3.5 && metres < 4.5, `${metres} m/s from a metre up`);
    const last = played.at(-1);
    assert.ok(last);
    assert.equal(feetOf(last), BED);
    assert.ok(
      played.every(({ cues }) => cues.every((one) => one.cue !== 'jump')),
    );
  });

  it('keeps a body on the bed off both platforms, its whole width', () => {
    for (const [yaw, edge] of [
      [Math.PI, EDGE + BODY_RADIUS],
      [0, FAR_EDGE - BODY_RADIUS],
    ] as const) {
      const played = walked(standingOn(0.75, yaw), ways, () => false, null, 90);
      const last = played.at(-1);
      assert.ok(last);
      assert.ok(Math.abs(last.pose.u - edge) < 1e-6);
      assert.ok(played.every((player) => isStanding(player)));
    }
  });

  it('takes a small body through a hole that opens over the bed on down to it', () => {
    const below = room.n + 1;
    const pit: Footing = {
      ...LEVEL_FLOOR,
      raised: [],
      sunk: [strip(0, 1)],
    };
    const over: Ways = {
      ...allOpen,
      footingOf: (one) => (one.n === below ? pit : LEVEL_FLOOR),
    };
    const played = walked(
      small(),
      over,
      (player) => player.pose.n === below && isStanding(player),
      holed,
    );
    const acts = played.flatMap(({ act }) => (act === null ? [] : [act.act]));
    assert.deepEqual([...new Set(acts)], ['falling', 'dropping', 'landing']);
    const landed = played.find(({ act }) => act?.act === 'landing');
    assert.ok(landed);
    const [cue] = landed.cues;
    assert.ok(cue?.cue === 'landing' && cue.speed > landSpeed(0) / SMALL);
    const last = played.at(-1);
    assert.ok(last);
    assert.equal(feetOf(last), BED);
  });
});

describe('play, the steps of a track', () => {
  const corner = { x: 264_288n, y: 261_216n };

  it('takes a body through every door onto the tracks and back, on its feet', () => {
    const { isDoor, footingOf } = plantedWalls;
    const isDown = (one: Room): boolean =>
      footingOf(one).flights.some(({ landing }) => landing > 0);
    let doors = 0;
    for (const cell of cellsFrom(corner, 160)) {
      const tunnel: Room = { n: METRO_FLOOR, ...cell };
      if (!isDown(tunnel)) continue;
      for (const inner of wallsAround(tunnel).filter((wall) => isDoor(wall))) {
        doors += 1;
        const facings = [inner, fromOtherSide(inner)] as const;
        for (const [facing, feet] of [
          [facings[1], BED],
          [facings[0], 0],
        ] as const) {
          const from = roomBeyond(fromOtherSide(facing));
          const way = facing.toward;
          const middle = doorwayMiddle(from, facing);
          const back = feet === 0 ? 0.36 : 0.3;
          const [u, v] = facing.isEast
            ? [middle[0] - way * back, middle[2]]
            : [middle[0], middle[2] - way * back];
          const yaw = Math.atan2(middle[2] - v, middle[0] - u);
          const gaze = { yaw, elevation: 0, scale: 1 };
          const ground = groundAt(plantedWalls, { ...from, u, v });
          let player = standingAt({
            ...from,
            u,
            v,
            ...gaze,
            eyeAbove: EYE_HEIGHT + ground,
          });
          for (let nth = 0; nth < 150; nth += 1) {
            const input = { ...ahead, use: player.door === null };
            player = play(player, input, FRAME, plantedWalls, null);
            assert.ok(isStanding(player), `falls at ${roomKey(tunnel)}`);
            if (nth > 30 && Math.abs(feetOf(player) - feet) < 1e-3) break;
          }
          assert.ok(
            Math.abs(feetOf(player) - feet) < 1e-3,
            `${roomKey(tunnel)}, to ${feet}: ${feetOf(player)}`,
          );
          assert.equal(roomKey(player.pose), roomKey(roomBeyond(facing)));
        }
      }
    }
    assert.ok(doors > 10, `${doors} doors`);
  });
  /** The top and the foot of every flight of steps in a stretch of the planted metro. */
  const flights = cellsFrom(corner, 160).flatMap((cell) => {
    const one: Room = { n: METRO_FLOOR, ...cell };
    const { rails, flights: down } = plantedWalls.footingOf(one);
    if (down.length === 0) return [];
    return rails.flatMap((left, nth) => {
      const right = rails[nth + 1];
      if (nth % 2 === 1 || right === undefined) return [];
      const amid = (end: 'a' | 'b'): InRoom => ({
        u: (left[end].u + right[end].u) / 2,
        v: (left[end].v + right[end].v) / 2,
      });
      return [{ one, top: amid('a'), foot: amid('b') }];
    });
  });

  it('takes a body up and down every flight on its feet', () => {
    assert.ok(flights.length > 20, `${flights.length} flights`);
    for (const { one, top, foot } of flights) {
      for (const [from, to, feet] of [
        [foot, top, 0],
        [top, foot, BED],
      ] as const) {
        const [du, dv] = [to.u - from.u, to.v - from.v];
        const start = play(
          standingAt({
            ...one,
            // Off the very end of it, where the next room begins.
            u: from.u + du / 50,
            v: from.v + dv / 50,
            yaw: Math.atan2(dv, du),
            elevation: 0,
            scale: 1,
            eyeAbove: EYE_HEIGHT,
          }),
          STILL,
          FRAME,
          plantedWalls,
          null,
        );
        const played = walked(
          start,
          plantedWalls,
          (player) => Math.abs(feetOf(player) - feet) < 1e-3,
          null,
          120,
        );
        const last = played.at(-1);
        assert.ok(last);
        assert.ok(
          Math.abs(feetOf(last) - feet) < 1e-3,
          `${roomKey(one)}: ${feetOf(last)}`,
        );
        assert.ok(played.every((player) => isStanding(player)));
      }
    }
  });
});
