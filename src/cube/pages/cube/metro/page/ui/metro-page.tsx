import { Jost } from 'next/font/google';

import { pick } from '@/kernel/shared/lib/collections';

import { StationThere, type WithOrigin } from './station-there';

const jost = Jost({ subsets: ['latin'] });

/** A station of the metro, any of them. */
export const MetroPage = ({ origin = '' }: WithOrigin) => (
  <div {...pick(jost, 'className')}>
    <StationThere {...{ origin }} />
  </div>
);
