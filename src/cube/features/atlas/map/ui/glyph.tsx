import type { Steer } from '../model/steer';
import classes from './glyph.module.scss';

/** What each of the whole floor's buttons is drawn as, on a square 20 a side. */
const DRAWN: Record<Steer | 'close', string> = {
  whole: 'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4',
  out: 'M4 10h12',
  in: 'M4 10h12M10 4v12',
  centre: 'M10 5a5 5 0 1 0 0 10a5 5 0 1 0 0-10M10 1v4M10 15v4M1 10h4M15 10h4',
  close: 'M4.5 4.5l11 11M15.5 4.5l-11 11',
};

type GlyphProps = { of: keyof typeof DRAWN };

export function Glyph({ of }: GlyphProps) {
  return (
    <svg className={classes['glyph']} viewBox="0 0 20 20" aria-hidden>
      <path d={DRAWN[of]} />
    </svg>
  );
}
