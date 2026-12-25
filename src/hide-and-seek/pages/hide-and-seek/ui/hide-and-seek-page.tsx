import { Gabarito } from 'next/font/google';

import { pick } from '@/kernel/shared/lib/collections';

import COPY from '../config/messages/en.json';
import { HideAndSeekGame } from './hide-and-seek-game';

const gabarito = Gabarito({ subsets: ['latin'] });

export function HideAndSeekPage() {
  return (
    <div {...pick(gabarito, 'className')}>
      <HideAndSeekGame {...COPY} />
    </div>
  );
}
