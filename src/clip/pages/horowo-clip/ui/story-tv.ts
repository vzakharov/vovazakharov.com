import {
  ellipse,
  ink,
  limb,
  type Path,
  path,
  type Pen,
} from '@/clip/shared/ink';

import { STORY_PALETTE } from './palette-story';

/** The story's frame: a phone held upright, in its own units. */
export const STORY_FRAME = { width: 1080, height: 1920 } as const;

/** Where the set's screen sits in the story's frame: the tape's 4:3 picture, as wide as the cabinet allows. */
export const STORY_SCREEN = { x: 80, y: 530, width: 920, height: 690 } as const;

const CABINET = { x: 30, y: 480, width: 1020, height: 920, corner: 60 };
const PANEL = { x: 80, y: 1250, width: 920, height: 110, corner: 18 };
const KNOBS = [820, 930] as const;
const KNOB_RADIUS = 36;
// The speaker's slits, left of the knobs.
const SLITS = 9;
const SLIT_SPAN = [120, 560] as const;
// The rabbit-ear antenna: where its rods meet on the cabinet, and their tips.
const ANTENNA_FOOT = [540, 468] as const;
const ANTENNA_TIPS = [
  [300, 220],
  [790, 210],
] as const;

function roundedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  r: number,
): Path {
  const [right, bottom] = [x + width, y + height];
  return path(
    `M${String(x + r)} ${String(y)} L${String(right - r)} ${String(y)} Q${String(right)} ${String(y)} ${String(right)} ${String(y + r)} L${String(right)} ${String(bottom - r)} Q${String(right)} ${String(bottom)} ${String(right - r)} ${String(bottom)} L${String(x + r)} ${String(bottom)} Q${String(x)} ${String(bottom)} ${String(x)} ${String(bottom - r)} L${String(x)} ${String(y + r)} Q${String(x)} ${String(y)} ${String(x + r)} ${String(y)} Z`,
  );
}

const rectOf = (box: typeof PANEL | typeof CABINET): Path =>
  roundedRect(box.x, box.y, box.width, box.height, box.corner);

/** The rabbit-ear antenna: two rods from a dome on the cabinet's top, a ball on each tip. */
function antenna(pen: Pen): void {
  for (const [n, tip] of ANTENNA_TIPS.entries()) {
    limb(pen, [ANTENNA_FOOT, tip], STORY_PALETTE.rod, 8, 90 + n);
    ink(pen, ellipse(tip, 14), { fill: STORY_PALETTE.rod, seed: 92 + n });
  }
  ink(pen, ellipse(ANTENNA_FOOT, 74, 40), {
    fill: STORY_PALETTE.panel,
    seed: 94,
  });
}

/** The panel under the screen: the speaker's slits and two knobs. */
function panel(pen: Pen): void {
  ink(pen, rectOf(PANEL), { fill: STORY_PALETTE.panel, seed: 96 });
  const [from, to] = SLIT_SPAN;
  const step = (to - from) / (SLITS - 1);
  const [top, bottom] = [PANEL.y + 28, PANEL.y + PANEL.height - 28];
  for (let n = 0; n < SLITS; n += 1) {
    const x = from + n * step;
    ink(
      pen,
      path(`M${String(x)} ${String(top)} L${String(x)} ${String(bottom)}`),
      { width: 7, seed: 100 + n },
    );
  }
  const y = PANEL.y + PANEL.height / 2;
  for (const [n, x] of KNOBS.entries()) {
    ink(pen, ellipse([x, y], KNOB_RADIUS), {
      fill: STORY_PALETTE.knob,
      seed: 110 + n,
    });
    ink(
      pen,
      path(
        `M${String(x)} ${String(y)} L${String(x + KNOB_RADIUS * 0.6)} ${String(y - KNOB_RADIUS * 0.6)}`,
      ),
      { width: 6, seed: 112 + n },
    );
  }
}

/** A few lines of grain down the cabinet's wood, either side of the screen. */
function grain(pen: Pen): void {
  const sides = [
    [CABINET.x + 22, STORY_SCREEN.x - 14],
    [STORY_SCREEN.x + STORY_SCREEN.width + 14, CABINET.x + CABINET.width - 22],
  ] as const;
  for (const [n, [left, right]] of sides.entries()) {
    const x = (left + right) / 2;
    ink(
      pen,
      path(
        `M${String(x)} ${String(CABINET.y + 70)} Q${String(left)} ${String(CABINET.y + 420)} ${String(x)} ${String(CABINET.y + 760)}`,
      ),
      { stroke: STORY_PALETTE.grain, width: 4, seed: 120 + n },
    );
  }
}

/**
 * An old wooden television standing in the story's frame, rabbit ears and
 * all, its screen left for the picture: the wall, the antenna, the cabinet,
 * its grain and its panel.
 */
export function storyTv(pen: Pen): void {
  const { ctx } = pen;
  ctx.fillStyle = STORY_PALETTE.wall;
  ctx.fillRect(0, 0, STORY_FRAME.width, STORY_FRAME.height);
  antenna(pen);
  ink(pen, rectOf(CABINET), { fill: STORY_PALETTE.cabinet, seed: 98 });
  grain(pen);
  panel(pen);
}
