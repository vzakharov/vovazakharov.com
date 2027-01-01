/**
 * The flies' and the bees' part of `play-mushrooms.ts`'s tap sequence,
 * played after the butterflies': every kind released to its limit, each
 * tapped at rest, a bee planting a flower, and what `flier-watch.ts` saw
 * over every frame of the whole run read back and held to its bounds.
 */

import { z } from 'zod';

import {
  FLIGHT_HABITS,
  type InsectKind,
} from '@/mushrooms/entities/insect/index.node-safe';
import { INSECT_LIMITS } from '@/mushrooms/features/insects-fly/index.node-safe';

import { checkWatch } from './flier-bounds.ts';
import {
<<<<<<< HEAD
  type controlsSchema,
=======
  type Controls,
  type Point,
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
  pointSchema,
  topSchema,
} from './mushroom-probe-answers.ts';
import type { Expect, Page } from './mushroom-probe-drive.ts';
import { fliersOn, type Insect, landed } from './play-fliers.ts';

import { inTurn, timesInTurn } from '@/scene/scripts/lib/in-turn';

/** How many taps are aimed at a fly in flight, and how many must reach it. */
const FLYING_TAPS = 10;
const FLYING_REACHED = 9;
/** How long a fly tapped in flight must have flown, and still have to fly, in ms, so the tap lands mid-flight. */
const MID_FLIGHT = 150;
/**
 * The longest way between two perches on any screen, in butterfly sizes
 * (`Places`), past the 44.6 measured on the desktop.
 */
const FARTHEST = 46;
/**
 * Frames per look while waiting for a fly in flight to be drawn on screen,
 * and the most looks: one past a fly's longest flight, `FARTHEST` at its
 * cruise, the longest any fly in flight can stay off the screen.
 */
const SIGHT_LOOK = 15;
const SIGHT_LOOKS =
  Math.ceil(
    Math.max(
      FLIGHT_HABITS.fly.flying[1],
      (1000 * FARTHEST) / FLIGHT_HABITS.fly.cruising,
    ) /
      ((SIGHT_LOOK * 1000) / 60),
  ) + 1;

/** Frames per look while waiting for a bee to plant, and the most looks. */
const PLANT_LOOK = 30;
const PLANT_LOOKS = 180;

const plantedSchema = z.object({
  count: z.number(),
  last: z
    .object({
      id: z.string(),
      visible: z.boolean(),
      scale: z.number(),
      x: z.number(),
      y: z.number(),
    })
    .nullable(),
});

/**
 * How many flowers the bees have planted, and the one planted as `id` as
 * drawn, the newest where no id is given: its `scale` how far it has grown,
 * the depth it stands at aside.
 */
const plantedAs = (id?: string) => `(() => {
  const scene = window.__game.scene.scenes[0];
  const { planted } = scene.meadow;
  const newest = ${id === undefined ? 'planted.at(-1)' : `planted.find((each) => each.id === ${JSON.stringify(id)})`};
  const shown = newest && scene.flowers.shown.get(newest.id);
  return {
    count: planted.length,
    last: shown
      ? {
          id: newest.id,
          visible: shown.container.visible,
          // The bed draws a flower at its growth times the zoom of the
          // depth it stands at.
          scale: shown.container.scaleY / shown.stands.zoom,
          ...__probe.toScreen(shown.container),
        }
      : null,
  };
})()`;

type Fliers = ReturnType<typeof fliersOn>;

/** Steps until an insect of `kind` sits still in sight with time to stay; `undefined` if none does. */
async function restingOf(
  { waitFor }: Fliers,
  kind: InsectKind,
): Promise<Insect | undefined> {
  return waitFor((all, at) =>
    all.find(
      (insect) =>
        insect.kind === kind &&
        insect.inSight &&
        landed(insect, at) &&
        insect.leaves - at > 600,
    ),
  );
}

/** Taps `resting` where it is drawn, and expects it off and the tap passed on to its perch. */
async function tapAtRest(
  page: Page,
  { insects, shown, now, topsAt, expectPassedOn }: Fliers,
  expect: Expect,
  resting: Insect,
): Promise<void> {
  await page.shoot(`f2-${resting.kind}-resting`);
  // Another insect flying over it takes the tap first, as it should, so the
  // tap waits for a moment when this one is on top where it is drawn.
<<<<<<< HEAD
  const onTop = async (
    looks: number,
  ): Promise<z.infer<typeof pointSchema> | undefined> => {
=======
  const onTop = async (looks: number): Promise<Point | undefined> => {
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
    const drawn = await shown(resting.id);
    const still = (await insects()).find((each) => each.id === resting.id);
    if (!drawn || still?.legs !== resting.legs) return undefined;
    const point = pointSchema.parse(drawn);
    const [top] = await topsAt([point]);
    if (top === `insect:${resting.id}`) return point;
    if (looks === 0) return undefined;
    await page.step(3);
    return onTop(looks - 1);
  };
  const point = await onTop(20);
  if (!point) {
    expect(false, `no tap where ${resting.id} rests ever reached it`);
    return;
  }
  await page.tap(point);
  const tappedAt = await now();
  await page.step(2);
  const startled = (await insects()).find((each) => each.id === resting.id);
  expect(
    startled?.legs === resting.legs + 1 &&
      Math.abs(startled.departs - tappedAt) < 100,
    `a tap on ${resting.id} at rest did not send it off`,
  );
  await expectPassedOn(resting, tappedAt);
  await page.step(10);
  await page.shoot(`f2-${resting.kind}-startled`);
}

/**
 * Taps a fly in flight where it is drawn on the screen, `FLYING_TAPS` times, among every
 * other insect in the air, and expects at least `FLYING_REACHED` of the taps
 * to reach it: a tap goes to the body nearest the finger, whatever is drawn
 * over it. How many the insect drawn on top would have let through is noted
 * beside it.
 */
async function tapFlying(
  page: Page,
  { waitFor, shown, now, tappable }: Fliers,
  expect: Expect,
  note: (line: string) => void,
): Promise<void> {
  const tally = { aimed: 0, reached: 0, onTop: 0 };
  /** What each tap that missed reached instead, by the scene's hit test (`topAt`), and where. */
  const missed: string[] = [];
  /** Steps until a fly is mid-flight and drawn on the screen, where a child could tap it; `undefined` if none ever is. */
  const flyingInSight = async (
    looks: number,
<<<<<<< HEAD
  ): Promise<
    { fly: Insect; point: z.infer<typeof pointSchema> } | undefined
  > => {
=======
  ): Promise<{ fly: Insect; point: Point } | undefined> => {
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
    const fly = await waitFor((all, at) =>
      all.find(
        (insect) =>
          insect.kind === 'fly' &&
          insect.to.kind !== 'away' &&
          at > insect.departs + MID_FLIGHT &&
          at < insect.arrives - MID_FLIGHT,
      ),
    );
    const drawn = fly && (await shown(fly.id));
    if (!fly || !drawn) return undefined;
    const point = pointSchema.parse(drawn);
    if (await tappable(point)) return { fly, point };
    if (looks <= 1) return undefined;
    await page.step(SIGHT_LOOK);
    return flyingInSight(looks - 1);
  };
  await timesInTurn(FLYING_TAPS, async () => {
    const found = await flyingInSight(SIGHT_LOOKS);
    if (!found) return;
    const { fly, point } = found;
    const top = await page.evaluate(
      `__probe.topAt(${JSON.stringify({ ...point, drawn: true })})`,
      topSchema,
    );
    const reaches = await page.evaluate(
      `__probe.topAt(${JSON.stringify(point)})`,
      topSchema,
    );
    const before = await now();
    await page.tap(point);
    await page.step(2);
    const tappedAt = (await shown(fly.id))?.tappedAt;
    tally.aimed += 1;
    if (top === `insect:${fly.id}`) tally.onTop += 1;
    if (typeof tappedAt === 'number' && tappedAt * 1000 >= before) {
      tally.reached += 1;
    } else {
      missed.push(
        `${String(reaches)} at (${point.x.toFixed(0)}, ${point.y.toFixed(0)})`,
      );
    }
    await page.step(20);
  });
  expect(
    tally.aimed === FLYING_TAPS && tally.reached >= FLYING_REACHED,
    `of ${String(tally.aimed)} taps at a fly in flight, ${String(tally.reached)} reached it, under ${String(FLYING_REACHED)} of ${String(FLYING_TAPS)}; the rest reached ${missed.join(', ')}`,
  );
  note(
    `taps at a fly in flight: ${String(tally.reached)} of ${String(tally.aimed)} reached it; the top-drawn insect alone would have let ${String(tally.onTop)} through`,
  );
}

/** What the scene sees of the flowers: how many in sight, and how many with room to plant beside. */
async function flowerSight(page: Page) {
  return page.evaluate(
    '({ flowers: __probe.scene.perches.sight.flowers.length, room: __probe.scene.perches.sight.room.length })',
    z.object({ flowers: z.number(), room: z.number() }),
  );
}

/**
 * Every kind at its limit over a full forest, fly agarics among it: a fly
 * and a bee released past their limits send their oldest away, and each
 * tapped at rest takes off, the tap going on to its perch.
 */
export async function playBuzzers(
  page: Page,
<<<<<<< HEAD
  controls: z.infer<typeof controlsSchema>,
=======
  controls: Controls,
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
  expect: Expect,
  note: (line: string) => void,
): Promise<void> {
  const fliers = fliersOn(page, expect);
  const { state, insects } = fliers;
  const room = 6 - (await state()).mushrooms.length;
  await timesInTurn(room, async (index) => {
    await page.tap(controls.plus);
    await page.step(30);
    const cap =
      controls.picker[index % 2 === 0 ? 0 : index % controls.picker.length];
    if (cap) await page.tap(cap);
    await page.step(60);
  });
  const sight = await flowerSight(page);
  note(
    `${String((await state()).mushrooms.length)} mushrooms standing; ${String(sight.flowers)} flowers in sight, ${String(sight.room)} with room to plant beside`,
  );

  await inTurn(['fly', 'bee'] as const, async (kind) => {
    const limit = INSECT_LIMITS[kind];
    await timesInTurn(limit + 1, async () => {
      await page.tap(controls.releases[kind]);
      await page.step(12);
    });
    const ofKind = (await insects()).filter((each) => each.kind === kind);
    const staying = ofKind.filter((each) => each.to.kind !== 'away');
    expect(
      ofKind.length === limit + 1 && staying.length === limit,
      `${String(limit + 1)} ${kind} releases left ${String(staying.length)} staying, not ${String(limit)}`,
    );
    expect(
      ofKind[0]?.to.kind === 'away',
      `the last ${kind} released did not send the oldest away`,
    );
  });
  await page.step(20);
  await page.shoot('f1-buzzers-arriving');
  await tapFlying(page, fliers, expect, note);

  const fly = await restingOf(fliers, 'fly');
  if (fly) await tapAtRest(page, fliers, expect, fly);
  else expect(false, 'no fly ever sat still to be tapped');
  // The bees may find every flower taken here; alone, below, they must not.
  const bee = await restingOf(fliers, 'bee');
  if (bee) await tapAtRest(page, fliers, expect, bee);
  else note('no bee found a free flower among the butterflies to be tapped at');
  await checkWatch(page, expect, note, ['butterfly', 'fly']);
}

/**
 * Bees alone on a fresh meadow, where no butterfly takes the flowers they go
 * between: one at rest is tapped, and they are left until one plants a
 * flower beside one it pollinated, which grows up where it is drawn — wherever
 * the scene offers room to plant at all.
 */
export async function playPlanting(
  page: Page,
<<<<<<< HEAD
  controls: z.infer<typeof controlsSchema>,
=======
  controls: Controls,
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
  expect: Expect,
  note: (line: string) => void,
): Promise<void> {
  const fliers = fliersOn(page, expect);
  const { insects, now } = fliers;
  const sight = await flowerSight(page);
  note(
    `bees alone: ${String(sight.flowers)} flowers in sight, ${String(sight.room)} with room to plant beside`,
  );
  await timesInTurn(INSECT_LIMITS.bee, async () => {
    await page.tap(controls.releases.bee);
    await page.step(20);
  });
  const bee = await restingOf(fliers, 'bee');
  if (bee) await tapAtRest(page, fliers, expect, bee);
  else expect(false, 'no bee ever sat still to be tapped, alone on the meadow');
  const before = await page.evaluate(plantedAs(), plantedSchema);
  /** Steps until a flower is planted, `looks` looks at the most, a frame shot of the bees in the air on the way. */
  const untilPlanted = async (
    looks: number,
    shotAloft: boolean,
  ): Promise<z.infer<typeof plantedSchema>> => {
    await page.step(PLANT_LOOK);
    const seen = await page.evaluate(plantedAs(), plantedSchema);
    if (seen.count > before.count || looks <= 1) return seen;
    const at = await now();
    const flying = (await insects()).some(
      (each) => at > each.departs + 150 && at < each.arrives - 150,
    );
    if (flying && !shotAloft) await page.shoot('f3-bees-aloft');
    return untilPlanted(looks - 1, shotAloft || flying);
  };
  const planted = await untilPlanted(PLANT_LOOKS, false);
  if (planted.count > before.count) {
    await page.step(12);
    await page.shoot('p1-planted-growing');
    await page.step(90);
    // The one seen planted, which the bees may since have planted beside.
    const grown = await page.evaluate(
      plantedAs(planted.last?.id),
      plantedSchema,
    );
    expect(
      grown.last?.visible === true && Math.abs(grown.last.scale - 1) < 0.02,
      `the planted flower is not drawn full grown: ${JSON.stringify(grown.last)}`,
    );
    note(
      `planted ${String(grown.count)} flower(s), the first seen at (${String(Math.round(grown.last?.x ?? 0))}, ${String(Math.round(grown.last?.y ?? 0))})`,
    );
    await page.shoot('p2-planted-open');
  } else if (sight.room > 0) {
    expect(false, 'no bee planted a flower, with room offered to plant');
  } else {
    note('no room to plant on this meadow, so no bee planted');
  }
  await checkWatch(page, expect, note, ['bee']);
}
