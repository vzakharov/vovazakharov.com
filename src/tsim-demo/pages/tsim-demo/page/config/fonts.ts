import { Figtree, Newsreader } from 'next/font/google';

const figtree = Figtree({ variable: '--font-figtree', subsets: ['latin'] });

/** The brain's voice: every word it says is in this one. */
const newsreader = Newsreader({
  variable: '--font-newsreader',
  subsets: ['latin'],
  style: 'italic',
  weight: '500',
});

export const FONT_CLASSES = `${figtree.variable} ${newsreader.variable}`;
