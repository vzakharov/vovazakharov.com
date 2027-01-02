import type { Sized, WithWidth } from '@/kernel/shared/typings';

/**
 * The widths a picture is also served at, each at most double the one before: a
 * picture drawn from the smallest that covers it decodes at most four times the
 * pixels the screen shows of it, short of the last step to its own size.
 */
const WIDTHS = [80, 160, 320, 640, 1280, 1920] as const;

/** A picture at the size it was taken. */
export const WHOLE = 'whole';
export type Rung = (typeof WIDTHS)[number] | typeof WHOLE;

/** Each picture's own size in pixels, by its item's `src`. */
export type PictureSizes = Readonly<Record<string, Sized>>;

/** A picture's own size; one the board's files lack is an error. */
export function sizeOf(pictures: PictureSizes, src: string): Sized {
  const size = pictures[src];
  if (size === undefined) throw new Error(`no picture at ${src}`);
  return size;
}

/** Every size a picture is served at: the widths short of its own, and its own. */
export const rungsOf = ({ width }: WithWidth): Rung[] => [
  ...WIDTHS.filter((rung) => rung < width),
  WHOLE,
];

/** The smallest size that covers `needed` pixels across; the picture's own where none does. */
export const rungFor = (picture: WithWidth, needed: number): Rung =>
  rungsOf(picture).find((rung) => rung === WHOLE || rung >= needed) ?? WHOLE;

/** Where a picture is served at a size, under its board's address: `images/a.webp`, `images-80/a.webp`. */
export const servedPicture = (src: string, rung: Rung): string =>
  rung === WHOLE ? src : src.replace('/', `-${rung}/`);
