/**
 * A strafe: a swipe leftward from bare ground, 150 px or to the screen's
 * edge, whichever is nearer, since a finger past the edge goes unread — the
 * eye walking after the finger and flung on from its lift — then
 * `c` held 1.5 s; each walks the eye square to a heading it never
 * turns. The swipe is shot at its lift and at rest, the key mid-way.
 */

import type { z } from 'zod';

import { GLIDE_TAU } from '@/mushrooms/shared/lib/glide';
import {
  pinholeOf,
  planeSeen,
  sidewaysOf,
  SLOP,
  STRIDE_FLING_FASTEST,
  walking,
} from '@/mushrooms/shared/world';

import {
  type cameraSchema,
  eyeSchema,
  pointSchema,
} from './mushroom-probe-answers.ts';
import { type Expect, FPS, type Page } from './mushroom-probe-drive.ts';
import { BARE_START } from './play-taps.ts';
import {
  checkWalk,
  DRAG_MOVES,
  goneAlong,
  type Seen,
  SETTLE_FRAMES,
  turned,
  WALKING,
  walkingSchema,
} from './play-walk-checks.ts';

export async function playStrafes(
  page: Page,
  camera: z.infer<typeof cameraSchema>,
  bob: number,
  expect: Expect,
  note: (line: string) => void,
): Promise<void> {
  const eye = async () => page.evaluate('__probe.eye()', eyeSchema);
  /** `seen` from `from`: square to the heading, which holds, and walked `by`'s way. */
  const checkSquare = (from: Seen, seen: readonly Seen[], by: string) => {
    const last = seen.at(-1) ?? from;
    const along = goneAlong(from, last, from.heading);
    const side = goneAlong(from, last, sidewaysOf(from.heading));
    const turnedMost = Math.max(
      ...seen.map(({ heading }) => Math.abs(turned(from.heading, heading))),
    );
    expect(
      turnedMost < 1e-9,
      `${by}: strafing turned the eye ${turnedMost.toFixed(6)} rad`,
    );
    expect(
      side > 0 && Math.abs(along) <= 0.02 * side,
      `${by}: walked ${side.toFixed(3)} rightward and ${along.toFixed(3)} on, not square to the heading`,
    );
    return side;
  };

  const start = await page.evaluate(BARE_START, pointSchema.nullable());
  if (start === null) {
    note('no bare ground to drag from: the strafing drag is not played');
  } else {
    const lens = pinholeOf(camera);
    const azimuth = (x: number) => (x - lens.x) / lens.arc;
    const swipe = Math.min(150, start.x - 1);
    const to = { ...start, x: start.x - swipe };
    const pressed = await eye();
    /** How far straight ahead the ground under the finger at `from` stands. */
    const aheadOf = (from: number) => {
      const under = planeSeen(walking(camera), pressed, {
        ...start,
        x: from,
      });
      if (!under)
        throw new Error(
          `no ground under (${String(from)}, ${String(start.y)})`,
        );
      return goneAlong(pressed, under, pressed.heading);
    };
    const frames = DRAG_MOVES;
    const down = await page.dragTraced(
      start,
      to,
      frames,
      '__probe.eye()',
      eyeSchema,
    );
    await page.step(1);
    await page.shoot('walk-strafe-drag-lift');
    const chase = await page.trace(FPS * 4, '__probe.eye()', eyeSchema);
    await page.step(1);
    await page.shoot('walk-strafe-drag-rest');
    checkWalk(pressed, [...down, ...chase], bob, 'drag', expect, note, frames);
    const went = checkSquare(
      pressed,
      [...down, ...chase],
      'a drag from the ground',
    );
    const sideAt = (seen: Seen) =>
      goneAlong(pressed, seen, sidewaysOf(pressed.heading));
    const lifted = down.at(-1) ?? pressed;
    const atLift = sideAt(lifted);
    // The lift flings the eye on from the finger's last frame, the lock
    // measuring the ground from where it crossed the slop, no faster than the
    // fling's most.
    const ahead = aheadOf(start.x - SLOP);
    const finger =
      ahead *
      (Math.tan(azimuth(to.x + swipe / frames)) - Math.tan(azimuth(to.x))) *
      FPS;
    const carry = Math.min(STRIDE_FLING_FASTEST, finger) * GLIDE_TAU;
    const flung = went - atLift;
    expect(
      flung >= carry * 0.8 && flung <= carry * 1.02,
      `a quick swipe from the ground flung the eye on ${flung.toFixed(3)}, not the ${(carry * 0.8).toFixed(3)}..${carry.toFixed(3)} its ${finger.toFixed(2)} units/s carries`,
    );
    const caught = chase.findIndex((seen) => sideAt(seen) >= 0.9 * went);
    expect(
      caught / FPS <= 1,
      `a quick swipe from the ground took ${(caught / FPS).toFixed(2)} s to glide nine tenths of its way`,
    );
    note(
      `a ${swipe.toFixed(0)} px swipe from the ground (y ${start.y.toFixed(0)}, ${ahead.toFixed(2)} ahead, the finger at ${finger.toFixed(2)} units/s) strafed ${went.toFixed(3)}: ${atLift.toFixed(3)} by the lift, ${flung.toFixed(3)} flung, nine tenths ${(caught / FPS).toFixed(2)} s after it`,
    );
  }

  const keyed = await eye();
  await page.key('KeyC', 'keyDown');
  const held = await page.trace(Math.round(FPS * 0.75), WALKING, walkingSchema);
  await page.step(1);
  await page.shoot('walk-strafe-key');
  held.push(
    await page.evaluate(WALKING, walkingSchema),
    ...(await page.trace(Math.round(FPS * 0.75), WALKING, walkingSchema)),
  );
  await page.key('KeyC', 'keyUp');
  held.push(...(await page.trace(SETTLE_FRAMES, WALKING, walkingSchema)));
  checkWalk(keyed, held, bob, 'KeyC', expect, note);
  checkSquare(keyed, held, 'c');
}
