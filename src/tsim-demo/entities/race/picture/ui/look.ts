import type { Who } from '../../rulebook';
import type { Palette } from '../config/palettes';

/** How a race is drawn: everything about it that is no part of the race itself. */
export type Look = {
  palette: Palette;
  /** The families the words of the sentence and all other lettering are set in. */
  wordFont: string;
  labelFont: string;
  /** How far above the bottom the layers are numbered, in pixels, and where your progress is shown, if it is. */
  numbersAt: number;
  progressAt: number | null;
  fog: HTMLCanvasElement | null;
  says: Lettering;
};

/** The words in the picture. */
export type Lettering = Record<Who, string> & {
  layer: string;
  waiting: string;
  /** What gets you out when a neuron keeps you waiting. */
  goBack: string;
  fullStop: string;
  comma: string;
};
