import type { Canvas } from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import type { Shown } from '../../views';

/** How the game stands in nothing but letters, and what each letter on the board is, on the strip a terminal keeps for it. */
export function drawStatus(
  canvas: Canvas,
  kit: Kit,
  { standing }: Shown,
): void {
  const { cast, font, layout, words } = kit;
  const [strip] = layout.strips;
  if (strip === undefined) return;
  const { score, lives, round, progress, meter, time } = standing;
  const across = Math.floor(strip.wide / font.pitch);
  let y = strip.y + 6;
  const line = (text: string, ink: number): void => {
    if (y + font.leading > strip.y + strip.tall) return;
    font.write(canvas, text.slice(0, across), { x: strip.x, y }, { ink });
    y += font.leading;
  };
  /** So many letters of ten, for how much there is of something. */
  const barOf = (share: number): string => {
    const many = Math.max(3, Math.min(10, across - 2));
    const lit = Math.round(Math.max(0, Math.min(1, share)) * many);
    return `(${'='.repeat(lit)}${'.'.repeat(many - lit)})`;
  };
  for (const text of font.wrapped(words.title, strip.wide)) {
    line(text, INK.accent);
  }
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
  for (const { id, letter, kind } of cast) {
    const name = words.names[id]?.one ?? '';
    if (name === '' || kind.role === 'ground') continue;
    line(`${letter} ${name}`, INK.dim);
  }
}
