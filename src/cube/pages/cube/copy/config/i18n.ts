import {
  DAILY_GIFT,
  FIRST_GIFT,
  GIFTED_TO,
} from '@/cube/shared/backend-protocol';
import { formatCubles } from '@/cube/entities/cuble/index.node-safe';

import MESSAGES from './messages/en.json';

/** `message` with the amounts of the gifts it tells of. */
const withGifts = (message: string): string =>
  message
    .replace('{first}', formatCubles(FIRST_GIFT))
    .replace('{daily}', formatCubles(DAILY_GIFT))
    .replace('{most}', formatCubles(GIFTED_TO - DAILY_GIFT));

const { offer, menu } = MESSAGES;

/** All that `/cube` says, its account window's words aside. */
export const COPY = {
  ...MESSAGES,
  offer: {
    ...offer,
    short: withGifts(offer.short),
    nobody: withGifts(offer.nobody),
  },
  menu: {
    ...menu,
    aboutText: menu.aboutText.map((paragraph) => withGifts(paragraph)),
  },
};
