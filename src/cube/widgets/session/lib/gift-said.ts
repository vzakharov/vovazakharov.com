import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';

import type { Gift } from '@/cube/shared/backend-protocol';
import { formatCubles } from '@/cube/entities/cubles/index.node-safe';

import COPY from '../config/messages/en.json';

/** What a page tells whoever has just been given cubles for showing up. */
export const giftSaid = ({ cubles, isFirst }: Gift): ReactNode =>
  fillSlots(isFirst ? COPY.firstGift : COPY.gift, {
    count: formatCubles(cubles),
  });
