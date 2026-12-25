import { YOU } from '@/arcade/entities/game';

import { type Box, type Canvas, fill, lay, type Spot } from '../../canvas';
import { INK } from '../../colour';
import { CHIPS } from '../../hardware';
import type { Kit, Member } from '../../kit';
import { type Scenery, sceneryOf, sprinkle } from '../../scenery';
import { logoOf } from '../../type';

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
      ({ texture, kind }) => texture === null && worth.includes(kind.role),
    )
    .toSorted(
      (one, other) =>
        worth.indexOf(one.kind.role) - worth.indexOf(other.kind.role),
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

type Title = (canvas: Canvas, prompt: string, seconds: number) => void;

/** The machine's name, its cast, who made it and when, and a line that blinks. */
export function titleOf(kit: Kit): Title {
  const { chip, words, font, sheet, palette, lettering, tongue } = kit;
  const name = tongue.say(words.title);
  const rolls = kit.rolls.under('title');
  const { wide, tall, monitor } = CHIPS[chip];
  const isFine = tall >= 240;
  const isRaster = monitor === 'raster' && chip !== 'home';
  const scene = isRaster ? rolls.weighed('scene', SCENES) : 'none';
  const isLow = rolls.happens('low', 0.25);
  const span = {
    wide: wide - (wide >> 4),
    tall: Math.round(tall * rolls.among('tall', [0.32, 0.38, 0.44])),
  };
  const logo = logoOf(broken(name, isFine ? 3 : 2), span, lettering);
  const logoAt = {
    x: (wide - span.wide) >> 1,
    y: Math.round(tall * (isLow ? 0.36 : 0.09)),
  };
  let backdrop: Canvas | null = null;
  const members = stars(kit);
  const cell = Math.round(tall / rolls.among('cast', [9, 11, 8]));
  const troupe = rolls.among('troupe', ['parade', 'row', 'giant'] as const);
  const paradeY = isLow ? tall * 0.18 : tall * 0.66;

  const show = (
    canvas: Canvas,
    member: Member,
    { x, y }: Spot,
    side: number,
    seconds: number,
    heading: number,
  ): void => {
    const size = {
      wide: Math.max(4, Math.round((side * wide * 3) / (tall * 4))),
      tall: Math.max(4, Math.round(side)),
    };
    const step = Math.floor(seconds * 6) + member.id;
    const picture = sheet.drawn(member.thing, { step, heading }, size);
    const isLeft = heading > 8 && heading < 24;
    lay(
      canvas,
      picture,
      { x: x - size.wide / 2, y: y - size.tall / 2 },
      {
        row: palette.rowOf(member.id),
        flip: isLeft && sheet.facing(member.thing) === 'side',
      },
    );
  };

  const drawTroupe = (canvas: Canvas, seconds: number): void => {
    if (troupe === 'giant') {
      const [hero, rival] = [members[1] ?? members[0], members[0]];
      const side = tall * 0.42;
      if (hero !== undefined) {
        show(
          canvas,
          hero,
          { x: wide * 0.76, y: tall * 0.68 },
          side,
          seconds / 3,
          16,
        );
      }
      if (rival !== undefined) {
        show(
          canvas,
          rival,
          { x: wide * 0.26, y: tall * 0.7 },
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
        count: 60,
        drift: { x: seconds * 9, y: 0 },
        seconds,
        seed: rolls.whole('stars', 0, 999),
      });
    }
    drawTroupe(canvas, seconds);
    lay(canvas, logo, logoAt);
    const middle = wide / 2;
    const shadow = INK.black;
    const foot = tall - font.leading * 2 - (isFine ? 6 : 0);
    const by = `${tongue.say(words.maker)} ${String(words.year)}`;
    const line = font.widthOf(`© ${by}`) < wide - 4 ? `© ${by}` : by;
    font.write(
      canvas,
      line,
      { x: middle, y: foot + font.leading },
      {
        ink: INK.text,
        align: 'middle',
        shadow,
      },
    );
    if (seconds % 1 < 0.62) {
      const asked = tongue.say(prompt);
      const scale =
        isFine &&
        font.widthOf(asked, 2) < wide * 0.7 &&
        rolls.happens('large', 0.4)
          ? 2
          : 1;
      const y = foot - (isFine ? 8 : 1) - (scale - 1) * 7;
      const long = font.widthOf(asked, scale);
      if (scene !== 'none') {
        fill(
          canvas,
          {
            x: middle - long / 2 - 3,
            y: y - 2,
            wide: long + 6,
            tall: font.leading * scale + 1,
          },
          INK.black,
        );
      }
      font.write(
        canvas,
        asked,
        { x: middle, y },
        {
          ink: INK.accent,
          align: 'middle',
          scale,
        },
      );
    }
  };
}
