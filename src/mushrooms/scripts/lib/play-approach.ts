/**
 * The walk into the forest, `play-mushrooms.ts`'s run on a fresh meadow. The
 * forest is grown at its densest, from `+` until it refuses, here and again
 * `SOW_APART` s of `↓` back; the eye turns onto its haziest back-row mushroom
 * and walks up on `↑` until it is drawn `CLOSE` times its starting size, by
 * when its haze has dropped. A tap on its painted cap (`paintedCap`, never the
 * scene's own hit test) selects it and one `OUTSIDE` px off its outline does
 * not; the eye then turns all the way round. The frames' median is reported
 * against the frame budget (`lib/frame-budget.ts`), this being the fill rate's
 * worst case, and the re-tends and re-sights along the way are timed beside it.
 */

import { z } from 'zod';

import type { Sized } from '@/kernel/shared/typings';

import { TAP_RADIUS } from '@/mushrooms/shared/lib/tap-reach';
import { HAZE_DRIFT, pinholeOf, TURN_CRUISE } from '@/mushrooms/shared/world';
import { INSECT_LIMITS } from '@/mushrooms/features/insects-fly/index.node-safe';

import { againstBudget, budgetReport } from './frame-budget.ts';
import {
  cameraSchema,
<<<<<<< HEAD
  type controlsSchema,
  eyeSchema,
  hitchesSchema,
=======
  type Controls,
  eyeSchema,
  hitchesSchema,
  type Point,
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
  pointSchema,
  stateSchema,
  tendFramesSchema,
} from './mushroom-probe-answers.ts';
import {
  type Arrow,
  type Expect,
  FPS,
  type Page,
} from './mushroom-probe-drive.ts';
import { paintedCap, painting, paintingSchema } from './painted-cap.ts';

import { timesInTurn } from '@/scene/scripts/lib/in-turn';
import { median } from '@/scene/scripts/lib/median';

/**
 * How many times the size it set off at the walked-up mushroom is drawn at
 * the least. Not its opening size: one walked up to from behind the opening
 * is drawn below the screen's foot by the time it is half as big again.
 */
const CLOSE = 1.5;
/** How far outside the walked-up mushroom's outline, in CSS px, a tap must not take it. */
const OUTSIDE = 4;
/** How long `↓` is held between the two clusters the forest is grown in, in seconds. */
const SOW_APART = 4;
/** The most `+` taps one cluster is grown by, should `+` never refuse. */
const MOST_GROWN = 30;
/** How near the screen's middle, as a share of its width, the eye is turned onto its mushroom. */
const AIMED = 0.04;
/** The most `↑` frames the walk up may take before it is called short. */
const MOST_WALK = FPS * 12;
/** Frames enough for a held key's ease to come to rest. */
const SETTLE = 120;

/** The farthest apart any two mushrooms' feet stand, in plane units. */
const SPREAD_OF = `(() => {
  const feet = __probe.scene.meadow.mushrooms.map(({ foot }) => foot);
  return Math.max(0, ...feet.flatMap((one) =>
    feet.map((other) => Math.hypot(one.x - other.x, one.y - other.y)),
  ));
})()`;

/** Every mushroom drawn: how many times its opening size, its painted haze, where on the screen its foot stands, and its depth. */
const STANDS = `[...__probe.scene.bed.shown]
  .filter(([, { graphics }]) => graphics.visible)
  .map(([id, { graphics, stands, haze }]) => ({
    id,
    zoom: stands.zoom,
    haze,
    ahead: stands.ahead,
    ...__probe.toScreen(graphics),
  }))`;
const standsSchema = z.array(
  pointSchema.extend({
    id: z.string(),
    zoom: z.number(),
    haze: z.number(),
    ahead: z.number(),
  }),
);
type Stand = z.infer<typeof standsSchema>[number];

/**
 * Points `OUTSIDE` px out from `id`'s outline, cap, gills and stem, on
 * screen, each pushed out from the cap's middle, highest first: where the
 * finger pad round a mushroom reached and its drawn body does not.
 */
const outsides = (id: string) => `(() => {
  const { graphics, hit } = __probe.scene.bed.shown.get(${JSON.stringify(id)});
  const matrix = graphics.getWorldTransformMatrix();
  const middle = __probe.capMiddle(${JSON.stringify(id)});
  return [...hit.cap, ...hit.gills, ...hit.stem]
    .map(({ x, y }) => __probe.toScreen(matrix.transformPoint(x, y, {})))
    .map(({ x, y }) => {
      const away = Math.hypot(x - middle.x, y - middle.y) || 1;
      return {
        x: x + ((x - middle.x) / away) * ${String(OUTSIDE)},
        y: y + ((y - middle.y) / away) * ${String(OUTSIDE)},
      };
    })
    .toSorted((a, b) => a.y - b.y);
})()`;

export async function playApproach(
  page: Page,
<<<<<<< HEAD
  controls: z.infer<typeof controlsSchema>,
=======
  controls: Controls,
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
  expect: Expect,
  note: (line: string) => void,
): Promise<void> {
  const state = async () => page.evaluate('__probe.state()', stateSchema);
  const stands = async () => page.evaluate(STANDS, standsSchema);
  const standOf = async (id: string) =>
    (await stands()).find((stand) => stand.id === id);
  const screen = await page.evaluate(
    '__probe.scene.layout.camera',
    cameraSchema,
  );
  const { arc } = pinholeOf(screen);
  // A frame at a time, since `page.step(n)` draws and times only its last,
  // each with the re-tends and re-sights it ran.
  const carried: Carried[] = [];
  const stepOne = async () => {
    await page.step(1);
    const hitches = await page.evaluate('__probe.hitches()', hitchesSchema);
    carried.push({ ...hitches, ms: page.rendered.at(-1) ?? 0 });
  };
  const stepEach = async (frames: number) => timesInTurn(frames, stepOne);

  // The forest, grown from `+` and the picker's buttons in turn until `+`
  // refuses, here and again `SOW_APART` s back, so the walk up goes through
  // the near cluster into the far one.
  const sow = async (tries: number): Promise<void> => {
    if (tries === MOST_GROWN) return;
    await page.tap(controls.plus);
    await page.step(30);
    if (!(await state()).picking) return;
    const cap = controls.picker[tries % controls.picker.length];
    if (cap) await page.tap(cap);
    await page.step(90);
    return sow(tries + 1);
  };
  // The bees out first, so their plantings land while the forest grows and
  // the walk goes up, each a re-tend on the frame it lands on.
  await page.evaluate('__probe.tendFrames()', tendFramesSchema);
  await timesInTurn(INSECT_LIMITS.bee, async () => {
    await page.tap(controls.releases.bee);
    await page.step(20);
  });
  await sow(0);
  const first = (await state()).mushrooms.length;
  await page.key('ArrowDown', 'keyDown');
  await page.step(FPS * SOW_APART);
  await page.key('ArrowDown', 'keyUp');
  await page.step(SETTLE);
  await sow(0);
  const grown = await state();
  const spread = await page.evaluate(SPREAD_OF, z.number());
  note(
    `the forest stands ${String(grown.mushrooms.length)} mushrooms, ${String(first)} grown at the opening and the rest ${String(SOW_APART)} s of ↓ back, their feet at most ${spread.toFixed(2)} units apart`,
  );

  // Its haziest mushroom on the screen, away from the controls and not the
  // one selected, is the back row the walk goes up to.
<<<<<<< HEAD
  const onScreen = ({ x, y }: z.infer<typeof pointSchema>) =>
=======
  const onScreen = ({ x, y }: Point) =>
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
    x > 0.15 * screen.width && x < 0.85 * screen.width && y < screen.height;
  const [target] = (await stands())
    .filter((stand) => onScreen(stand) && stand.id !== grown.selected)
    .toSorted((a, b) => b.haze - a.haze);
  if (target === undefined) {
    expect(
      false,
      'the grown forest has no mushroom on the screen to walk up to',
    );
    return;
  }
  await page.step(1);
  await page.shoot('final-forest');

  // Turned onto it, a held key at a time, until it stands at the middle.
  const aim = async (tries: number): Promise<Stand | undefined> => {
    const now = await standOf(target.id);
    if (!now) return undefined;
    const offset = now.x - screen.width / 2;
    if (Math.abs(offset) <= AIMED * screen.width || tries === 0) return now;
    const key: Arrow = offset > 0 ? 'ArrowRight' : 'ArrowLeft';
    const frames = Math.max(
      2,
      Math.round(((Math.abs(offset) / arc / TURN_CRUISE) * FPS) / 2),
    );
    await page.key(key, 'keyDown');
    await page.step(frames);
    await page.key(key, 'keyUp');
    await page.step(SETTLE);
    return aim(tries - 1);
  };
  const aimed = await aim(8);
  if (aimed === undefined) {
    expect(false, `turning onto ${target.id} lost it from the screen`);
    return;
  }

  // Up to it on `↑`, every frame drawn and timed.
  const timed = page.rendered.length;
  const closeAt = CLOSE * aimed.zoom;
  await page.key('ArrowUp', 'keyDown');
  const walkUp = async (frames: number): Promise<Stand | undefined> => {
    await stepOne();
    const now = await standOf(target.id);
    if (!now || now.zoom >= closeAt || frames >= MOST_WALK) return now;
    return walkUp(frames + 1);
  };
  await page.evaluate('__probe.hitches()', hitchesSchema);
  const reached = await walkUp(0);
  await page.key('ArrowUp', 'keyUp');
  await stepEach(SETTLE);
  const close = await standOf(target.id);
  const eye = await page.evaluate('__probe.eye()', eyeSchema);
  expect(
    close !== undefined && close.zoom >= closeAt,
    `↑ walked up to ${target.id} until it was drawn ${String(reached?.zoom.toFixed(2))} times its opening size, short of ${closeAt.toFixed(2)} (the eye at ${eye.x.toFixed(2)}, ${eye.y.toFixed(2)})`,
  );
  if (close === undefined) return;
  expect(
    target.haze - close.haze >= HAZE_DRIFT,
    `walked up to ${target.id} its painted haze went ${target.haze.toFixed(3)} → ${close.haze.toFixed(3)}, not down`,
  );
  note(
    `walked up to ${target.id}: drawn ${target.zoom.toFixed(2)} → ${close.zoom.toFixed(2)} times its opening size, ${target.ahead.toFixed(2)} → ${close.ahead.toFixed(2)} ahead, painted haze ${target.haze.toFixed(3)} → ${close.haze.toFixed(3)}`,
  );
  await page.shoot('final-near');

  // A tap just outside its outline does not take it; one on its cap does.
  const outside = (
    await page.evaluate(outsides(target.id), z.array(pointSchema))
  ).find((point) => reachable(point, controls, screen));
<<<<<<< HEAD
  const reachedThere = async (point: z.infer<typeof pointSchema>) =>
=======
  const reachedThere = async (point: Point) =>
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
    page.evaluate(
      `__probe.topAt(${JSON.stringify(point)})`,
      z.string().nullable(),
    );
  const free =
    outside !== undefined &&
    [null, `mushroom:${target.id}`].includes(await reachedThere(outside));
  if (outside === undefined || !free) {
    note(
      `no point ${String(OUTSIDE)} px outside ${target.id} is clear of the rest: the outside tap is not played`,
    );
  } else {
    const before = (await state()).selected;
    await page.tap(outside);
    await page.step(2);
    const after = (await state()).selected;
    expect(
      after !== target.id || before === target.id,
      `a tap ${String(OUTSIDE)} px outside ${target.id}'s outline at (${outside.x.toFixed(0)}, ${outside.y.toFixed(0)}) selected it`,
    );
  }
  const painted = await page.evaluate(painting(target.id), paintingSchema);
  const { at: cap, turn } = paintedCap(painted, screen);
  expect(
    Math.abs(turn - painted.turn) < 1e-9,
    `${target.id}'s genes, splayed as its foot stands it, turn ${turn.toFixed(4)}, not the ${painted.turn.toFixed(4)} the bed stood it at: the painted cap is read off the wrong outline`,
  );
  await page.tap(cap);
  await page.step(2);
  expect(
    (await state()).selected === target.id,
    `a tap on ${target.id}'s painted cap at (${cap.x.toFixed(0)}, ${cap.y.toFixed(0)}) reached ${String(await reachedThere(cap))}, not it`,
  );
  await page.step(40);
  await page.shoot('final-tap');

  // Turned all the way round there, at the closest approach.
  const half = Math.round((Math.PI / TURN_CRUISE) * FPS);
  await page.key('ArrowRight', 'keyDown');
  await stepEach(half);
  await page.shoot('final-close-turn');
  await stepEach(half + 30);
  await page.key('ArrowRight', 'keyUp');
  await stepEach(FPS);
  noteHitches(carried, note);
  const tendFrames = await page.evaluate(
    '__probe.tendFrames()',
    tendFramesSchema,
  );
  const planted = await page.evaluate('__probe.beePlanted()', z.number());
  const shares = tendFrames.map(({ tend }) => tend);
  note(
    `the frames whose update ran a tending call, across the approach with ${String(planted)} bee plantings: ${timings(tendFrames.map(({ ms }) => ms))}; the tending's share of each ${timings(shares)}`,
  );
  // A sow is held by the lawn's share of its frame, not the whole frame.
  expect(
    planted === 0 || shares.length > 0,
    `bees planted ${String(planted)} times and no frame ran a tending call`,
  );
  const heaviest = Math.max(0, ...shares);
  note(
    `frame budget: tending the lawn took at most ${heaviest.toFixed(1)} ms of one frame, ${againstBudget(heaviest)}`,
  );
  const frames = page.rendered.slice(timed);
  note(
    `walking into the forest and turning there: rendered-frame JS, ${budgetReport(frames)}, the slowest ${Math.max(...frames).toFixed(1)} ms`,
  );
}

/** A frame drawn on the walk or the turn: its JS time, and the re-tends and re-sights it ran, in ms. */
type Carried = z.infer<typeof hitchesSchema> & { ms: number };

/** How many of `values` there are, their median and their slowest, in ms. */
function timings(values: readonly number[]): string {
  return values.length === 0
    ? 'none'
    : `${String(values.length)}, median ${median(values).toFixed(1)} ms, slowest ${Math.max(...values).toFixed(1)}`;
}

/**
 * The hitches `carried` shows: how long each re-tend and re-sight took, and
 * the frames that ran one against those that ran neither, at the median and
 * the slowest. Measured, not judged: the frame budget reports the median.
 */
function noteHitches(
  carried: readonly Carried[],
  note: (line: string) => void,
): void {
  const plain = carried.filter(
    ({ tend, see }) => tend.length + see.length === 0,
  );
  for (const kind of ['tend', 'see'] as const) {
    const on = carried.filter((frame) => frame[kind].length > 0);
    note(
      `${kind === 'tend' ? "the lawn's tending calls (whole re-tends, gathers, slices)" : "the perches' re-sights"} on the walk and the turn: ${timings(on.flatMap((frame) => frame[kind]))}; the frames carrying one ${timings(on.map(({ ms }) => ms))}`,
    );
  }
  note(`the frames carrying neither: ${timings(plain.map(({ ms }) => ms))}`);
}

/** Whether a finger at `point` reaches the meadow: on the screen and off every control's tap reach. */
<<<<<<< HEAD
function reachable(
  point: z.infer<typeof pointSchema>,
  controls: z.infer<typeof controlsSchema>,
  screen: Sized,
): boolean {
=======
function reachable(point: Point, controls: Controls, screen: Sized): boolean {
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
  const buttons = [
    controls.plus,
    controls.minus,
    controls.map,
    controls.house,
    ...Object.values(controls.releases),
  ];
  return (
    point.x >= 0 &&
    point.x <= screen.width &&
    point.y >= 0 &&
    point.y <= screen.height &&
    buttons.every(
      (button) =>
        Math.hypot(button.x - point.x, button.y - point.y) > TAP_RADIUS * 2,
    )
  );
}
