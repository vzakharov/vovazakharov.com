import type { Canvas } from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import type { Shown } from '../../staging';

/** How the game stands in nothing but letters, and what each letter on the board is, on the strip a terminal keeps for it. */
export function drawStatus(
  canvas: Canvas,
  kit: Kit,
  { tally: standing }: Shown,
): void {
  const { cast, font, layout, words } = kit;
  const [strip] = layout.strips;
  if (strip === undefined) return;
  const { score, lives, round, progress, meter, time } = standing;
  const { x: left, y: top, wide, tall } = strip;
  let y = top + 6;
  /** Writes `text` to its end, on as many lines as that takes, beside `mark` where it has one. */
  const line = (text: string, ink: number, mark = ''): void => {
    const x = left + (mark === '' ? 0 : font.perLetter * 2);
    font.write(canvas, mark, { x: left, y }, { ink });
    for (const part of font.wrapped(text, left + wide - x)) {
      if (y + font.leading > top + tall) return;
      font.write(canvas, part, { x, y }, { ink });
      y += font.leading;
    }
  };
  /** So many letters of ten, for how much there is of something. */
  const barOf = (share: number): string => {
    const many = 10;
    const lit = Math.round(Math.max(0, Math.min(1, share)) * many);
    return `(${'='.repeat(lit)}${'.'.repeat(many - lit)})`;
  };
  line(words.title, INK.accent);
  y += 4;
  line(`SCORE ${String(score).padStart(5, '0')}`, INK.text);
  line(`LIVES ${'@'.repeat(Math.min(lives, 6))}`, INK.text);
  line(`ROUND ${String(round)}`, INK.text);
  if (time !== null) {
    line(`TIME ${String(Math.ceil(time * 99))}`, INK.text);
  }
  line('AIM', INK.dim);
  line(barOf(progress), INK.text);
  if (meter !== null) line(barOf(meter), INK.accent);
  y += 5;
  for (const { id, sign: letter, nature: kind } of cast) {
    const name = words.names[id]?.one ?? '';
    if (name === '' || kind.role === 'ground') continue;
    line(name, INK.dim, letter);
  }
}
