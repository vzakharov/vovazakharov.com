/**
 * The ghost bunny, the nursery wallpaper it was printed on, and the studio
 * audience of long ears seen from behind. An ear's flight off its head is here;
 * its smoke and sparks before and its burst after are `ear-fireworks`'.
 */

export type { Audience, EarFlight } from './model/crowd';
export { EAR_ROOT, earFlights } from './model/crowd';
export type { Arms } from './model/pose';
export { HELD_AT } from './model/pose';
export { studioAudience } from './ui/audience';
export {
  bunny,
  BUNNY_EYE,
  BUNNY_HEAD,
  bunnyEar,
  bunnyEarLining,
  buttonEye,
} from './ui/bunny';
export type { Cell } from './ui/wallpaper';
export { bunnyWallpaper, motifAt } from './ui/wallpaper';
export { wallpaperEyes } from './ui/wallpaper-eyes';
