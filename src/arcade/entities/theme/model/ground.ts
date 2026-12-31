import type { Metre } from '../config/metres';
import type { Scaled } from '../lib/scale';

/** What music is on: its scale and its bar. */
export type Ground = Scaled & { metre: Metre };

/** That, under so many bars, a chord each, by its root's degree. */
export type Bars = Ground & { chords: readonly number[] };
