import { Jost } from 'next/font/google';
import Link from 'next/link';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';

import { CreaturesThere } from '../../there';
import { COPY } from '../../words';
import classes from './creatures-page.module.scss';

const jost = Jost({ subsets: ['latin'] });

/** Each creature of the cube that is in this world, by its drawing, with how long until it is out and the way to it. */
export function CreaturesPage() {
  const cube = <Link href="/cube">{COPY.cube}</Link>;
  return (
    <main className={cx(classes['page'], jost.className)}>
      <header>
        <h1>{COPY.title}</h1>
        <p>{fillSlots(COPY.intro, { cube })}</p>
      </header>
      <CreaturesThere />
    </main>
  );
}
