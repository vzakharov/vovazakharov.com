import {
  Atkinson_Hyperlegible,
  Caveat,
  Fraunces,
  Shantell_Sans,
} from 'next/font/google';

// `adjustFontFallback` off in each: the stand-in it adds would set the glyphs a
// face lacks, arrows among them, in a resized Arial and change a card's height.

const display = Fraunces({
  variable: '--face-display',
  subsets: ['latin'],
  axes: ['opsz'],
  adjustFontFallback: false,
});

const hand = Caveat({
  variable: '--face-hand',
  subsets: ['latin'],
  weight: ['500', '700'],
  adjustFontFallback: false,
});

const note = Shantell_Sans({
  variable: '--face-note',
  subsets: ['latin'],
  weight: ['400', '600'],
  adjustFontFallback: false,
});

const body = Atkinson_Hyperlegible({
  variable: '--face-body',
  subsets: ['latin'],
  weight: ['400', '700'],
  adjustFontFallback: false,
});

/** The classes that put the board's four faces in reach of its stylesheet. */
export const FACES = [display, hand, note, body]
  .map(({ variable }) => variable)
  .join(' ');
