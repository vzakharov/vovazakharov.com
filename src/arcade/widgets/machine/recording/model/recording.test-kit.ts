import type { Picture } from '@/arcade/features/picture';

/** A picture that paints nothing, and keeps what it was last given to show. */
export function pictureSeen() {
  let scene: Parameters<Picture['paint']>[0] | null = null;
  const picture: Picture = {
    paint: (shown) => {
      scene = shown;
    },
    marquee: () => {
      throw new Error('Nobody asked for its name');
    },
    cardPages: 1,
    partAt: () => {
      throw new Error('Nobody went anywhere');
    },
    behind: () => [],
  };
  return { picture, scene: () => scene };
}
