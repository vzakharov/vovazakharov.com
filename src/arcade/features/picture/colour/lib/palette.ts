import type { Rolls } from '@/arcade/shared/rolls';
import type { Design, Kind, KindId } from '@/arcade/entities/game';

import { cheapest } from '../../canvas';
import { FIRST, MAGENTA_HUE, RED_HUE, WISHES } from '../config/wishes';
import { FACE, INK, INK_ROWS, ROW, SKY, SLOT, type Slot } from '../model/inks';
import { contrast, lightOf, type Rgb } from '../model/rgb';
import { apart, type Gun } from './guns';

/** How light it is behind the things: black, a deep colour, or daylight. */
export type Hour = 'night' | 'dusk' | 'day';

type WithHour = { hour: Hour };

/** Every ink's colour, and which row each kind is drawn in. */
export type Inks = WithHour & {
  colours: readonly Rgb[];
  /** The row of the kind's bodies of `hue`, or of its tiles. */
  rowOf: (kind: KindId, hue?: number) => number;
  /** The rows of what the place is made of, which stand back from the rest. */
  quiet: readonly number[];
  /** The hue of the kind, in degrees. */
  hueOf: (kind: KindId) => number;
};

/** The paints of one row, slot by slot from 0 on. */
export type Paints = readonly Rgb[];

export const paintsIn = ({ colours }: Inks, row: number): Paints =>
  colours.slice(row * 8, row * 8 + 8);

/** `inks` with `paints` in the rows kept for what a game is inside of. */
export function lent(inks: Inks, paints: readonly Paints[]): Inks {
  const colours = [...inks.colours];
  for (const [nth, own] of paints.entries()) {
    colours.splice((ROW.outer + nth) * 8, own.length, ...own);
  }
  return { ...inks, colours };
}

/** What the kinds' hues are: each what its role wishes for, as far from the others' as may be. */
function huesOf(
  kinds: readonly Kind[],
  ground: number,
  rolls: Rolls,
): Map<KindId, number> {
  const hues = new Map<KindId, number>();
  const order = kinds
    .map(({ role }, id) => ({ id, role }))
    .toSorted((a, b) => FIRST.indexOf(a.role) - FIRST.indexOf(b.role));
  /** How far a hue is from what the kind wishes for, from the ground's and from those that are taken. */
  const costOf = (id: KindId, role: Kind['role'], hue: number): number => {
    const dice = rolls.under(`hue/${String(id)}`);
    const { hues: wished } = WISHES[role];
    const far = Math.min(
      ...wished.map((wish, nth) => apart(wish, hue) + nth * 9),
    );
    let cost = far + dice.share(String(hue / 15)) * 30;
    for (const taken of hues.values()) {
      cost += Math.max(0, 55 - apart(taken, hue)) * 1.4;
    }
    return cost + Math.max(0, 40 - apart(ground, hue));
  };
  const others = Array.from({ length: 23 }, (_, n) => (n + 1) * 15);
  for (const { id, role } of order) {
    const best = cheapest([0, ...others], (hue) => costOf(id, role, hue));
    hues.set(id, role === 'ground' ? ground : best);
  }
  return hues;
}

type Setting = WithHour & {
  gun: Gun;
  /** How strong its colours are beside a plain machine's. */
  vivid: number;
};

/** The seven inks of one thing whose own colour is `hue`, its shades leaning `leans` degrees off it. */
function paintsOf(
  { gun, hour, vivid }: Setting,
  role: Kind['role'],
  hue: number,
  second: number,
  leans: number,
): Record<Slot, Rgb> {
  const wish = WISHES[role];
  const strong = wish.strong * vivid;
  const light = hour === 'day' ? wish.light * 0.78 : wish.light;
  const other = role === 'ground' ? light * 0.72 : hour === 'day' ? 0.72 : 0.86;
  return {
    [SLOT.main]: gun(light, strong, hue),
    [SLOT.shade]: gun(light * 0.66, strong * 0.95, hue + leans),
    [SLOT.light]: gun(Math.min(0.97, light + 0.17), strong * 0.6, hue - leans),
    [SLOT.second]: gun(other, strong * 0.85, second),
    [SLOT.deep]: gun(other * 0.62, strong * 0.85, second + leans),
    [SLOT.dark]: gun(0.13, 0.03 * vivid, hue),
    [SLOT.white]: gun(0.98, 0.01, 100),
  };
}

/** The colours of a machine playing `design`, all its choices of them thrown by `rolls`. */
export function paletteOf(
  { kinds }: Design,
  rolls: Rolls,
  setting: Setting,
): Inks {
  const { gun, hour, vivid } = setting;
  const leans = rolls.share('leans') < 0.5 ? 18 : -18;
  const ground = rolls.whole('ground', 0, 23) * 15;
  const hues = huesOf(kinds, ground, rolls);
  const colours: Rgb[] = Array.from({ length: INK_ROWS * 8 }, () => [0, 0, 0]);
  const setRow = (row: number, paints: Record<Slot, Rgb>): void => {
    for (const slot of Object.values(SLOT)) {
      colours[row * 8 + slot] = paints[slot];
    }
  };
  const rowsOfTwo = new Map<KindId, number>();
  let spare = ROW.kinds + kinds.length;
  const gap = rolls.among('second', [120, 180, 60, 200, 30]);
  for (const [id, kind] of kinds.entries()) {
    const hue = hues.get(id) ?? 0;
    const second = hue + gap + rolls.whole(`second/${String(id)}`, -2, 2) * 15;
    setRow(ROW.kinds + id, paintsOf(setting, kind.role, hue, second, leans));
    if (kind.form === 'body' && kind.hued && spare < ROW.outer) {
      setRow(spare, paintsOf(setting, kind.role, hue + 165, hue, leans));
      rowsOfTwo.set(id, spare);
      spare += 1;
    }
  }

  const isDay = hour === 'day';
  const daylight = gun(
    0.86,
    0.09 * vivid,
    ground + rolls.among('sky', [180, 40, 110]),
  );
  const behind = {
    night: gun(0, 0, 0),
    dusk: gun(0.25, 0.09 * vivid, ground + 20),
    // Three guns full on or off have few colours that are as light as day.
    day: lightOf(daylight) > 0.65 ? daylight : gun(1, 0, 0),
  }[hour];
  const accent = hues.get(0) ?? 100;
  const box = isDay ? gun(0.98, 0.02, ground) : gun(0, 0, 0);
  const panel = isDay
    ? gun(0.94, 0.04, ground)
    : gun(0.24, 0.08 * vivid, ground);
  const grounds = [behind, panel, box];
  /** A colour words can be read in on any ground they are written on: as light as `light`, or as much lighter or darker as it takes. */
  const written = (
    light: number,
    strong: number,
    hue: number,
    least: number,
  ): Rgb => {
    const step = isDay ? -0.04 : 0.04;
    for (let at = light; at > 0 && at < 1; at += step) {
      const colour = gun(at, strong, hue);
      if (grounds.every((one) => contrast(colour, one) >= least)) return colour;
    }
    return isDay ? [0, 0, 0] : [255, 255, 255];
  };
  Object.assign(colours, {
    [INK.back]: behind,
    [INK.text]: written(isDay ? 0.2 : 0.97, isDay ? 0.05 : 0.02, ground, 7),
    [INK.dim]: written(isDay ? 0.45 : 0.68, isDay ? 0.08 : 0.1, ground, 4),
    [INK.accent]: written(isDay ? 0.5 : 0.85, 0.19 * vivid, accent, 4),
    [INK.other]: written(
      isDay ? 0.5 : 0.7,
      0.23 * vivid,
      accent + 180 + gap / 4,
      4,
    ),
    [INK.panel]: panel,
    [INK.black]: gun(0, 0, 0),
    [INK.white]: gun(1, 0, 0),
    [INK.box]: box,
  });

  const from = ground + rolls.whole('sky/from', -3, 3) * 20;
  const to = from + rolls.among('sky/to', [60, 100, 140, -60, -100, 30]);
  const [far, near] = isDay ? [0.8, 0.93] : [0.12, 0.46];
  for (let n = 0; n < SKY; n += 1) {
    const share = n / (SKY - 1);
    colours[INK.sky + n] = gun(
      far + (near - far) * share ** 1.4,
      (isDay ? 0.08 : 0.05 + 0.13 * share) * vivid,
      from + (to - from) * share,
    );
  }

  const top = accent + rolls.among('logo', [0, 180, 40, -60, 240]);
  const bottom = top + rolls.among('logo/to', [40, -40, 90, -90, 180]);
  const isChrome = rolls.happens('logo/chrome', 0.3);
  for (let n = 0; n < FACE; n += 1) {
    const share = n / (FACE - 1);
    const chrome = share < 0.5 ? 0.55 + share * 0.85 : 0.35 + share * 0.6;
    // As far from the light behind them as letters of the night are from the dark.
    const light =
      (isChrome ? chrome : 0.94 - 0.36 * share) * (isDay ? 0.62 : 1);
    colours[INK.logo + n] = gun(
      light,
      (isChrome ? 0.1 : 0.1 + 0.13 * share) * vivid,
      isChrome && share >= 0.5 ? bottom : top + (bottom - top) * share,
    );
  }
  colours[INK.rim] = isDay ? gun(0.16, 0.05, bottom) : gun(0.97, 0.03, 100);
  colours[INK.side] = gun(0.4, 0.17 * vivid, bottom + 30);
  // As hot as harm is, but never the colour of the walls it is seen among.
  const hot = apart(ground, RED_HUE) < 40 ? MAGENTA_HUE : RED_HUE;
  colours[INK.harm] = isDay ? gun(0.48, 0.23, hot) : gun(0.6, 0.27, hot);

  const pale = gun(isDay ? 0.55 : 0.6, 0.21, 262);
  setRow(ROW.scared, {
    [SLOT.main]: pale,
    [SLOT.shade]: gun(0.42, 0.19, 268),
    [SLOT.light]: gun(0.82, 0.1, 230),
    [SLOT.second]: gun(0.9, 0.05, 20),
    [SLOT.deep]: gun(0.6, 0.08, 20),
    [SLOT.dark]: gun(0.95, 0.02, 100),
    [SLOT.white]: gun(0.95, 0.02, 100),
  });
  const lit = gun(1, 0, 0);
  setRow(ROW.flash, {
    [SLOT.main]: lit,
    [SLOT.shade]: lit,
    [SLOT.light]: lit,
    [SLOT.second]: lit,
    [SLOT.deep]: lit,
    [SLOT.dark]: gun(0.5, 0.2, 27),
    [SLOT.white]: lit,
  });
  return {
    hour,
    colours,
    rowOf: (kind, hue = 0) =>
      hue % 2 === 1
        ? (rowsOfTwo.get(kind) ?? ROW.kinds + kind)
        : ROW.kinds + kind,
    quiet: kinds.flatMap(({ role }, id) =>
      role === 'ground' || role === 'trail' ? [ROW.kinds + id] : [],
    ),
    hueOf: (kind) => hues.get(kind) ?? 0,
  };
}
