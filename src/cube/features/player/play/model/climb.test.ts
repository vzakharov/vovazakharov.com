import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dot3 } from '@/gpu/shared/view';

import { groundAt, minus, type Room } from '@/cube/entities/world';
import { cellsFrom, METRO_FLOOR } from '@/cube/entities/world/index.test-only';

import {
  CLIMB_TIME,
  headTipOf,
  LEAN_TIME,
  plantedWalls,
  viewOf,
} from '../../body';
import {
  BODY_RADIUS,
  EYE_HEIGHT,
  isStanding,
  type Player,
  standingAt,
  type Ways,
} from '../../body/index.test-only';
import { handsOf } from '../../hands';
import {
  BED,
  EDGE,
  FAR_EDGE,
  feetOf,
  standingOn,
  walked,
  ways,
} from './platform.test-kit';
import { play } from './play';
import { ahead, FRAME, room } from './play.test-kit';

const isUp = (player: Player): boolean =>
  isStanding(player) && feetOf(player) === 0;

describe('play, a climb onto a platform', () => {
  it('takes a body that walks on into an edge up over it, and lets it stand there', () => {
    for (const [yaw, edge, way] of [
      [Math.PI, EDGE, -1],
      [0, FAR_EDGE, 1],
    ] as const) {
      const played = walked(standingOn(0.75, yaw), ways, isUp, null, 300);
      const last = played.at(-1);
      assert.ok(last && isUp(last));
      const over = Number(last.pose.x - room.x) + last.pose.u - edge;
      assert.ok(over * way > BODY_RADIUS / 2, `${over} past the edge`);
      assert.ok(Math.cos(last.pose.yaw - yaw) > 1 - 1e-9);
      assert.ok(Math.abs(last.pose.elevation) < 1e-9);
      const climb = played.filter(({ act }) => act?.act === 'climbing');
      assert.ok(Math.abs(climb.length * FRAME - CLIMB_TIME) < 2 * FRAME);
      assert.equal(climb.flatMap(({ cues }) => cues).length, 3);
      const all = played.flatMap(({ pose: { eyeAbove } }) => eyeAbove);
      for (const [nth, eye] of all.slice(1).entries()) {
        const by = Math.abs(eye - (all[nth] ?? Number.NaN));
        assert.ok(by < 0.6 * FRAME, `the eye jumps ${by} at ${nth}`);
      }
      assert.ok(climb.some((player) => headTipOf(player) > 0.05));
      assert.equal(headTipOf(last), 0);
    }
  });

  it('turns a body to the edge the short way, whichever way it faces', () => {
    for (const yaw of [0.3, 2 * Math.PI - 0.3]) {
      const climb = walked(standingOn(0.75, yaw), ways, isUp, null, 300).filter(
        ({ act }) => act?.act === 'climbing',
      );
      assert.ok(climb.length > 0);
      for (const { pose } of climb)
        assert.ok(Math.abs(pose.yaw - yaw) < 0.4, `${yaw} to ${pose.yaw}`);
    }
  });

  it('puts both hands on the edge, and takes them off it', () => {
    const played = walked(standingOn(0.75), ways, isUp, null, 300);
    const on = played.find(
      ({ act }) => act?.act === 'climbing' && act.actFor > 0.4,
    );
    assert.ok(on);
    const corners = handsOf(on).flatMap((quad) => quad.corners);
    const over = corners.filter(([u, , v]) => u > FAR_EDGE && v > 0 && v < 1);
    assert.ok(over.length > corners.length / 3);
    assert.ok(Math.min(...over.map(([, y]) => y)) > -0.004);
    const last = played.at(-1);
    assert.ok(last);
    assert.deepEqual(handsOf(last), []);
  });

  it('has both arms come from beside the eye, so that no screen shows where they end', () => {
    const climb = walked(standingOn(0.75), ways, isUp, null, 300).filter(
      (player) => handsOf(player).length > 0,
    );
    assert.ok(climb.length > 30);
    for (const player of climb) {
      const { eye, ahead: gaze, right } = viewOf(player.pose);
      const sleeves = handsOf(player)
        .filter(({ surface }) => surface === 'fabric')
        .flatMap(({ corners }) => corners.map((corner) => minus(corner, eye)));
      for (const side of [1, -1]) {
        const arm = sleeves.filter((at) => dot3(at, right) * side > 0);
        assert.ok(Math.min(...arm.map((at) => dot3(at, gaze))) <= 0);
        assert.ok(Math.min(...arm.map((at) => Math.hypot(...at))) > 0.03);
      }
    }
  });

  it('waits for a body to lean on the edge, and for its face to be to it', () => {
    const played = walked(standingOn(0.75), ways, () => false, null, 40);
    const touched = played.findIndex(
      ({ pose }) => pose.u > FAR_EDGE - BODY_RADIUS - 1e-6,
    );
    const climbs = played.findIndex(({ act }) => act?.act === 'climbing');
    assert.ok(Math.abs((climbs - touched) * FRAME - LEAN_TIME) < 2 * FRAME);
    const past = walked(
      standingOn(FAR_EDGE - BODY_RADIUS, Math.PI / 3),
      ways,
      () => false,
      null,
      60,
    );
    assert.ok(past.every((player) => isStanding(player)));
  });

  it('is beyond a small body, and one with a wall over the edge', () => {
    const start = standingOn(0.75);
    const shrunk = {
      ...start,
      pose: { ...start.pose, scale: 0.1, eyeAbove: 0.1 * EYE_HEIGHT + BED },
    };
    const walledIn: Ways = {
      ...ways,
      isOpenEast: (_n, x) => x !== room.x,
    };
    for (const [from, walls] of [
      [shrunk, ways],
      [start, walledIn],
    ] as const) {
      const played = walked(from, walls, () => false, null, 300);
      assert.ok(played.every((player) => isStanding(player)));
    }
  });

  it('gets a body out of the planted metro wherever there is a platform to stand on', () => {
    let [tried, climbed] = [0, 0];
    for (const cell of cellsFrom({ x: 264_336n, y: 261_264n }, 24)) {
      const one: Room = { n: METRO_FLOOR, ...cell };
      for (const { a, b } of plantedWalls.footingOf(one).ledges) {
        const [u, v] = [(a.u + b.u) / 2, (a.v + b.v) / 2];
        const long = Math.hypot(b.u - a.u, b.v - a.v);
        if (long < 4 * BODY_RADIUS) continue;
        for (const way of [1, -1]) {
          const [out, aside] = [
            (way * (b.v - a.v)) / long,
            (way * (a.u - b.u)) / long,
          ];
          const at = {
            ...one,
            u: u + out * 1.5 * BODY_RADIUS,
            v: v + aside * 1.5 * BODY_RADIUS,
            yaw: Math.atan2(-aside, -out),
            elevation: 0,
            scale: 1,
          };
          const ground = groundAt(plantedWalls, at);
          if (ground !== BED || Math.min(at.u, at.v, 1 - at.u, 1 - at.v) < 0)
            continue;
          tried += 1;
          let player = standingAt({ ...at, eyeAbove: EYE_HEIGHT + ground });
          for (let nth = 0; nth < 180 && !isUp(player); nth += 1)
            player = play(player, ahead, FRAME, plantedWalls, null);
          if (isUp(player)) climbed += 1;
        }
      }
    }
    assert.ok(climbed > 10 && climbed === tried, `${climbed} of ${tried}`);
  });
});
