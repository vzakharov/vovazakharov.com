import { blankGlass, GLASS, type Glass } from '@/arcade/shared/glass';
import { PAD } from '@/arcade/entities/game';
import type { Held } from '@/arcade/widgets/machine';

import { leaning } from '../../hands';

/** The parts of a cabinet that change by themselves, by their `data-part`. */
type StandPart = 'glass' | 'marquee' | 'reflection' | 'halo';

/** Puts a picture on a glass; false for nothing. */
type Paint = (glass: Glass) => boolean;

/** A cabinet as it stands on the page, lit and showing. */
export type Stand = {
  readonly root: HTMLElement;
  /** Shows what `paint` puts on the glass, and lights the cabinet by it; as it was where that is nothing. */
  show: (paint: Paint) => void;
  /** Lights the panel over the glass with what `paint` puts on it; whether that was anything. */
  sign: (paint: Paint) => boolean;
  /** Goes by the look of what it holds now. */
  wear: (look: Held['look'] | null) => void;
  /** Moves the stick and the button as they are `held`, in `PAD`'s bits. */
  press: (held: number) => void;
  /** Stands `offset` cabinets to the right of the middle of the hall. */
  place: (offset: number) => void;
  /** Paints as sharp as it is seen. */
  fit: () => void;
  /** Has the keyboard's attention. */
  focus: () => void;
};

/** How many dots the sign has, in the proportions of its frame. */
const SIGN = [320, 56] as const;

/** How many dots the bezel mirrors of the glass, which the browser blurs by stretching them. */
const MIRROR = [24, 18] as const;

/** How many dots the light on the wall has. */
const HALO = [28, 23] as const;

/** Every so many bytes of a picture one is looked at for how bright it is: a prime number of dots apart. */
const STRIDE = 4 * 331;

/** What the machine in front is stacked at, over all that stand beside it. */
const NEAREST = 9;

/** How far off the middle a cabinet stands before one of its sides is seen. */
const SQUARE = 0.01;

/** The most screen dots a dot of the glass is painted with, across. */
const SHARPEST = 4;

/** How dark the gap between two lines of a picture tube is. */
const GAP = 'rgb(0 0 0 / 26%)';

function partOf(root: HTMLElement, part: StandPart): HTMLElement {
  const found = root.querySelector<HTMLElement>(`[data-part='${part}']`);
  if (found === null) throw new Error(`A cabinet has no ${part}`);
  return found;
}

function canvasOf(root: HTMLElement, part: StandPart): HTMLCanvasElement {
  const canvas = partOf(root, part);
  if (canvas instanceof HTMLCanvasElement) return canvas;
  throw new Error(`Nothing can be painted on the ${part} of a cabinet`);
}

const brushOf = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => {
  const brush = canvas.getContext('2d');
  if (brush === null) throw new Error('This browser paints no canvas');
  return brush;
};

/** A canvas of its own size that nobody sees. */
function easel(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  return brushOf(canvas);
}

const linesBySharpness = new Map<number, CanvasPattern | null>();

/**
 * The gaps between the lines of a tube whose dots are `sharp` screen dots
 * across. Every cabinet has the same: the browser stops the page to make one.
 */
function linesAt(sharp: number): CanvasPattern | null {
  const known = linesBySharpness.get(sharp);
  if (known !== undefined) return known;
  const line = easel(1, sharp);
  line.fillStyle = GAP;
  line.fillRect(0, sharp - 1, 1, 1);
  const lines = sharp === 1 ? null : line.createPattern(line.canvas, 'repeat');
  linesBySharpness.set(sharp, lines);
  return lines;
}

/** A canvas of a few dots, stretched over the part of a cabinet it hangs in. */
function hungIn(
  part: HTMLElement,
  [width, height]: readonly [number, number],
): CanvasRenderingContext2D {
  const brush = easel(width, height);
  part.replaceChildren(brush.canvas);
  return brush;
}

/** How bright a picture is, from 0 to 1. */
function brightness(pixels: Glass['pixels']): number {
  let [sum, count] = [0, 0];
  for (let at = 0; at + 2 < pixels.length; at += STRIDE) {
    sum += Math.max(pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0);
    count += 1;
  }
  return sum / (count * 255);
}

/** Light of `color` on a wall, gone toward the edges. */
function shineOn(wall: CanvasRenderingContext2D, color: string): void {
  const { width, height } = wall.canvas;
  const [x, y] = [width / 2, height / 2];
  const light = wall.createRadialGradient(x, y, 0, x, y, y - 1);
  light.addColorStop(0, `rgb(${color} / 60%)`);
  light.addColorStop(0.5, `rgb(${color} / 20%)`);
  light.addColorStop(1, `rgb(${color} / 0%)`);
  wall.clearRect(0, 0, width, height);
  wall.fillStyle = light;
  wall.fillRect(0, 0, width, height);
}

export function standIn(root: HTMLElement): Stand {
  const tube = canvasOf(root, 'glass');
  const screen = brushOf(tube);
  const mirror = hungIn(partOf(root, 'reflection'), MIRROR);
  const marquee = brushOf(canvasOf(root, 'marquee'));
  const wall = hungIn(partOf(root, 'halo'), HALO);
  const lights = root.querySelectorAll<HTMLElement>('[data-lit]');
  const glass = blankGlass();
  const picture = new ImageData(glass.pixels, glass.wide, glass.tall);
  const small = easel(GLASS.wide, GLASS.tall);
  let lines: CanvasPattern | null = null;
  let isTube = true;
  let sharp = 0;
  let light = 0;

  const sharpen = (next: number): void => {
    if (next === sharp) return;
    sharp = next;
    [tube.width, tube.height] = [GLASS.wide * next, GLASS.tall * next];
    screen.imageSmoothingEnabled = false;
    lines = linesAt(next);
  };
  sharpen(2);

  return {
    root,
    show: (paint) => {
      if (!paint(glass)) return;
      small.putImageData(picture, 0, 0);
      const { width, height } = tube;
      screen.drawImage(small.canvas, 0, 0, width, height);
      if (isTube && lines !== null) {
        screen.fillStyle = lines;
        screen.fillRect(0, 0, width, height);
      }
      mirror.drawImage(small.canvas, 0, 0, ...MIRROR);
      light += (brightness(glass.pixels) - light) * 0.35;
      const shine = (0.4 + 0.6 * Math.min(1, light * 1.7)).toFixed(3);
      for (const lit of lights) lit.style.opacity = shine;
    },
    sign: (paint) => {
      const sign = blankGlass(...SIGN);
      if (!paint(sign)) return false;
      marquee.putImageData(new ImageData(sign.pixels, ...SIGN), 0, 0);
      return true;
    },
    wear: (look) => {
      root.toggleAttribute('data-on', look !== null);
      if (look === null) return;
      isTube = look.monitor === 'raster' || look.monitor === 'mono';
      const glow = look.glow.join(' ');
      root.style.setProperty('--glow', glow);
      shineOn(wall, glow);
    },
    press: (held) => {
      const [across, down] = leaning(held);
      root.style.setProperty('--across', String(across));
      root.style.setProperty('--down', String(down));
      root.toggleAttribute('data-pressed', (held & PAD.button) !== 0);
    },
    place: (offset) => {
      const near = NEAREST - Math.round(Math.abs(offset));
      root.style.setProperty('--offset', offset.toFixed(4));
      root.style.setProperty('--near', String(near));
      const isAside = Math.abs(offset) > SQUARE;
      const toward = offset > 0 ? 'left' : 'right';
      root.dataset['side'] = isAside ? toward : 'none';
    },
    fit: () => {
      const seen = tube.getBoundingClientRect().width * devicePixelRatio;
      const across = Math.ceil(seen / GLASS.wide - 0.1);
      sharpen(Math.min(SHARPEST, Math.max(1, across)));
    },
    focus: () => {
      tube.focus({ preventScroll: true });
    },
  };
}
