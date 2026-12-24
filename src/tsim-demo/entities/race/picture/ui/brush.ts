import { BARE, type Edged } from '../config/palettes';

export function brushOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const brush = canvas.getContext('2d');
  if (!brush) throw new Error('This browser has no 2D canvas');
  return brush;
}

/** `ink` as strong as `strength`, 0 to 1. There is no thinner way to be `BARE`. */
export const thin = (ink: string, strength: number): string =>
  ink === BARE
    ? BARE
    : ink +
      Math.round(strength * 255)
        .toString(16)
        .padStart(2, '0');

/** Draws with `ink`, or rubs out what is already there if it is `BARE`. */
function inked(
  brush: CanvasRenderingContext2D,
  ink: string,
  draw: (ink: string) => void,
) {
  if (ink !== BARE) {
    draw(ink);
    return;
  }
  brush.save();
  brush.globalCompositeOperation = 'destination-out';
  draw('#000000');
  brush.restore();
}

/** A dash and a gap, in pixels, which round caps turn into dots `gap` apart. */
export const dots = (gap: number): readonly number[] => [0.5, gap];

export function stroke(
  brush: CanvasRenderingContext2D,
  ink: string,
  width: number,
  dash: readonly number[] = [],
) {
  inked(brush, ink, (style) => {
    brush.strokeStyle = style;
    brush.lineWidth = width;
    brush.setLineDash(dash);
    brush.stroke();
    // Lettering has its edge stroked too, and would come out dashed.
    brush.setLineDash([]);
  });
}

export function fill(brush: CanvasRenderingContext2D, ink: string) {
  inked(brush, ink, (style) => {
    brush.fillStyle = style;
    brush.fill();
  });
}

/** Starts a circle. */
export function circle(
  brush: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
) {
  brush.beginPath();
  brush.arc(x, y, radius, 0, Math.PI * 2);
}

export function glow(
  brush: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  ink: string,
  strength: number,
) {
  const light = brush.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, thin(ink, strength));
  light.addColorStop(1, thin(ink, 0));
  brush.fillStyle = light;
  brush.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** How lettering is set: its CSS font, its ink and what sets it off from what is under it. */
type Hand = Edged & { font: string; letterInk: string };

/** Lettering centred on `x`. */
export function letter(
  brush: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  { font, letterInk, edge }: Hand,
) {
  brush.font = font;
  brush.textAlign = 'center';
  inked(brush, thin(edge, 0.75), (style) => {
    brush.strokeStyle = style;
    brush.lineWidth = 6;
    brush.lineJoin = 'round';
    brush.strokeText(text, x, y);
  });
  brush.fillStyle = letterInk;
  brush.fillText(text, x, y);
}
