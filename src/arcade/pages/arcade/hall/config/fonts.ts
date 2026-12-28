import { Barlow_Condensed, Courier_Prime, Tilt_Neon } from 'next/font/google';

/** Bent glass over the door. */
const neon = Tilt_Neon({ variable: '--font-neon', subsets: ['latin'] });

/** Printed on panels, plates, boards and tickets. */
const label = Barlow_Condensed({
  variable: '--font-label',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
});

/** Typed by somebody on the paper stuck inside a machine. */
const typed = Courier_Prime({
  variable: '--font-typed',
  subsets: ['latin'],
  weight: '700',
});

export const FONT_CLASSES = `${neon.variable} ${label.variable} ${typed.variable}`;
