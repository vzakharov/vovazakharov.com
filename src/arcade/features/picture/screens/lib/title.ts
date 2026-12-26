import { YOU } from '@/arcade/entities/game';

import { type Box, type Canvas, fill, lay, type Spot } from '../../canvas';
import type { Member } from '../../cast';
import { INK } from '../../colour';
import { acrossFor, CHIPS } from '../../hardware';
import type { Kit } from '../../kit';
import { type Scenery, sceneryOf, sprinkle } from '../../scenery';
import { type Font, logoOf } from '../../type';

/** `title` in as many lines as sit well on a sign, no more than three. */
export function broken(title: string, most: number): string[] {
  const words = title.split(' ');
  if (title.length <= 9 || words.length === 1) return [title];
  const count = Math.min(most, title.length > 20 ? 3 : 2, words.length);
  const fair = title.length / count;
  const lines: string[] = [''];
  for (const word of words) {
    const last = lines.at(-1) ?? '';
    const isFull = last !== '' && last.length + word.length / 2 > fair;
    if (isFull && lines.length < count) lines.push(word);
    else lines[lines.length - 1] = last === '' ? word : `${last} ${word}`;
  }
  return lines;
}

/** Those of the cast worth showing off: the player, what is wanted and what is to be feared, before the rest. */
export function stars({ cast }: Kit): Member[] {
  const worth = ['you', 'foe', 'quarry', 'tool', 'ward', 'hazard', 'supply'];
  return cast
    .filter(
      ({ texture, nature }) => texture === null && worth.includes(nature.role),
    )
    .toSorted(
      (one, other) =>
        worth.indexOf(one.nature.role) - worth.indexOf(other.nature.role),
    );
}

const SCENES: ReadonlyArray<readonly [Scenery | 'none', number]> = [
  ['none', 1],
  ['sunset', 3],
  ['space', 3],
  ['hills', 2],
  ['town', 2],
  ['rays', 2],
  ['floor', 2],
  ['well', 2],
  ['bands', 1],
  ['quilt', 1],
];

/** Who made it and when, in letters and lines that `room` dots hold. */
function makerOf(
  { font, fine, words: { maker, vintage } }: Kit,
  room: number,
): { font: Font; lines: string[] } {
  const signed = `© ${maker} ${String(vintage)}`;
  const plain = signed.slice(2);
  for (const letters of [font, fine]) {
    for (const line of [signed, plain]) {
      const isHeld = letters.widthOf(line) <= room;
      if (isHeld) return { font: letters, lines: [line] };
    }
  }
  return { font: fine, lines: fine.wrapped(plain, room) };
}

type Title = (canvas: Canvas, prompt: string, seconds: number) => void;

/** The machine's name, its cast, who made it and when, and a line that blinks. */
export function titleOf(kit: Kit): Title {
  const { chip, words, font, sheet, palette, lettering, isWire } = kit;
  const name = words.title;
  const rolls = kit.rolls.under('title');
  const { wide, tall, monitor } = CHIPS[chip];
  const isFine = tall >= 240;
  const isRaster = monitor === 'raster' && chip !== 'home';
  const scene = isRaster ? rolls.weighed('scene', SCENES) : 'none';
  const troupe = rolls.among('troupe', ['parade', 'row', 'giant'] as const);
  // A giant stands where a low name would.
  const isLow = troupe !== 'giant' && rolls.happens('low', 0.25);
  const span = {
    wide: wide - (wide >> 4),
    tall: Math.round(tall * rolls.among('tall', [0.32, 0.38, 0.44])),
  };
  const logo = logoOf(broken(name, isFine ? 3 : 2), span, lettering, isWire);
  const logoAt = {
    x: (wide - span.wide) >> 1,
    y: Math.round(tall * (isLow ? 0.36 : 0.09)),
  };
  let backdrop: Canvas | null = null;
  const members = stars(kit);
  const cell = Math.round(tall / rolls.among('cast', [9, 11, 8]));
  const paradeY = isLow ? tall * 0.18 : tall * 0.66;

  const by = makerOf(kit, wide - 6);
  const foot = tall - font.leading * (by.lines.length + 1) - (isFine ? 6 : 0);

  const show = (
    canvas: Canvas,
    member: Member,
    { x, y }: Spot,
    side: number,
    seconds: number,
    heading: number,
  ): void => {
    const size = {
      wide: Math.max(4, Math.round(acrossFor(side, { wide, tall }))),
      tall: Math.max(4, Math.round(side)),
    };
    const step = Math.floor(seconds * 6) + member.id;
    const picture = sheet.drawn(
      member.thing,
      { strides: step, faces: heading },
      size,
    );
    const isLeft = heading > 8 && heading < 24;
    lay(
      canvas,
      picture,
      { x: x - size.wide / 2, y: y - size.tall / 2 },
      {
        inkRow: palette.rowOf(member.id),
        flip: isLeft && sheet.facing(member.thing) === 'side',
      },
    );
  };

  const drawTroupe = (canvas: Canvas, seconds: number): void => {
    if (troupe === 'giant') {
      const [hero, rival] = [members[1] ?? members[0], members[0]];
      // They stand on the line that blinks, under the name.
      const floor = foot - (isFine ? 18 : 3);
      const side = Math.min(tall * 0.4, floor - logoAt.y - span.tall * 0.95);
      if (hero !== undefined) {
        show(
          canvas,
          hero,
          { x: wide * 0.76, y: floor - side / 2 },
          side,
          seconds / 3,
          16,
        );
      }
      if (rival !== undefined) {
        show(
          canvas,
          rival,
          { x: wide * 0.26, y: floor - side / 4 },
          side * 0.5,
          seconds,
          0,
        );
      }
      return;
    }
    const gap = (wide * 0.8) / Math.max(1, members.length);
    if (troupe === 'row') {
      for (const [n, member] of members.entries()) {
        const x =
          wide / 2 + (n - (members.length - 1) / 2) * Math.min(gap, wide / 6);
        const hop = Math.abs(Math.sin(seconds * 3 + n)) * cell * 0.18;
        show(canvas, member, { x, y: paradeY - hop }, cell, seconds, 8);
      }
      return;
    }
    // The player chased across the glass, and then the other way about.
    const long = wide * 1.7;
    const gone = (seconds * wide * 0.16) % (long * 2);
    const isBack = gone > long;
    const at = isBack ? wide * 1.3 - (gone - long) : gone - wide * 0.35;
    for (const [n, member] of members.entries()) {
      const behind = member.id === YOU ? 0 : n * wide * 0.095 + wide * 0.05;
      const x = isBack ? at + (n === 0 ? wide * 0.3 : behind) : at - behind;
      show(canvas, member, { x, y: paradeY }, cell, seconds, isBack ? 16 : 0);
    }
  };

  return (canvas, prompt, seconds) => {
    const all: Box = { x: 0, y: 0, wide, tall };
    if (scene !== 'none') {
      const most = palette.hour === 'day' ? 1 : 0.86;
      backdrop ??= sceneryOf(scene, rolls, all, most);
      lay(canvas, backdrop, all);
    }
    if (scene === 'none' || scene === 'space' || scene === 'floor') {
      sprinkle(canvas, all, {
        stars: 60,
        drift: { x: seconds * 9, y: 0 },
        seconds,
        seed: rolls.whole('stars', 0, 999),
      });
    }
    drawTroupe(canvas, seconds);
    lay(canvas, logo, logoAt);
    const middle = wide / 2;
    const shadow = INK.box;
    for (const [n, text] of by.lines.entries()) {
      const at = { x: middle, y: foot + font.leading * (n + 1) };
      by.font.write(canvas, text, at, {
        ink: INK.text,
        align: 'middle',
        shadow,
      });
    }
    if (seconds % 1 < 0.62) {
      const scale =
        isFine &&
        font.widthOf(prompt, 2) < wide * 0.7 &&
        rolls.happens('large', 0.4)
          ? 2
          : 1;
      const y = foot - (isFine ? 8 : 1) - (scale - 1) * 7;
      const long = font.widthOf(prompt, scale);
      if (scene !== 'none') {
        fill(
          canvas,
          {
            x: middle - long / 2 - 3,
            y: y - 2,
            wide: long + 6,
            tall: font.leading * scale + 1,
          },
          INK.box,
        );
      }
      font.write(
        canvas,
        prompt,
        { x: middle, y },
        {
          ink: INK.accent,
          align: 'middle',
          times: scale,
        },
      );
    }
  };
}
