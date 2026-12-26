import type { Glass } from '@/arcade/shared/glass';

import { canvasOf, fill, lay } from '../../canvas';
import { GUNS, INK, paletteOf } from '../../colour';
import { plain } from '../../hardware';
import { type Kit, kitOf } from '../../kit';
import { type Scenery, sceneryOf } from '../../scenery';
import { broken, stars } from '../../screens';
import { logoOf } from '../../type';

/** The sign over a machine: printed, so in better colours than its glass has. */
export function marqueeOf(own: Kit): (glass: Glass) => void {
  // Whatever the glass is, the sign over it is printed.
  const { view } = own;
  const kit = kitOf(own, { chip: 'board', view });
  const { design, words, sheet, lettering } = kit;
  const rolls = kit.rolls.under('marquee');
  const palette = paletteOf(
    design,
    // The same colours the glass has, where its hardware has them.
    kit.rolls.under('colour'),
    {
      gun: GUNS.free,
      hour: 'night',
      vivid: 1.2,
    },
  );
  const scene = rolls.among<Scenery>('scene', [
    'rays',
    'sunset',
    'bands',
    'space',
    'well',
    'town',
    'quilt',
  ]);
  return (glass) => {
    const { wide, tall } = glass;
    const canvas = canvasOf(wide, tall);
    lay(canvas, sceneryOf(scene, rolls, glass, 1), { x: 0, y: 0 });
    const [hero, rival] = stars(kit);
    const side = Math.round(tall * 0.82);
    const isFlanked = rolls.happens('flanked', 0.75) && wide > tall * 3;
    const margin = isFlanked ? side + 4 : Math.round(wide * 0.04);
    if (isFlanked) {
      for (const [n, member] of [hero, rival ?? hero].entries()) {
        if (member === undefined) continue;
        const picture = sheet.drawn(
          member.thing,
          { strides: n, faces: n === 0 ? 0 : 16 },
          { wide: side, tall: side },
        );
        lay(
          canvas,
          picture,
          { x: n === 0 ? 3 : wide - side - 3, y: (tall - side) >> 1 },
          {
            inkRow: palette.rowOf(member.id),
            flip: n === 1 && sheet.facing(member.thing) === 'side',
          },
        );
      }
    }
    const span = { wide: wide - margin * 2, tall: Math.round(tall * 0.84) };
    const logo = logoOf(broken(words.title, 2), span, {
      ...lettering,
      edging: 2,
      back: Math.max(3, lettering.back),
    });
    lay(canvas, logo, { x: margin, y: (tall - span.tall) >> 1 });
    const edge = rolls.among('edge', [INK.white, INK.side, INK.accent]);
    fill(canvas, { x: 0, y: 0, wide, tall: 2 }, edge);
    fill(canvas, { x: 0, y: tall - 2, wide, tall: 2 }, edge);
    plain(palette, 'none')(canvas, glass, 0);
  };
}
