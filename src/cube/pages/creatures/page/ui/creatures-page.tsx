import { Jost } from 'next/font/google';
import Link from 'next/link';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';

import { CREATURES } from '@/cube/features/creatures';

import { CreaturesThere } from '../../there';
import { wakingOf } from '../../waking';
import { COPY } from '../../words';
import classes from './creatures-page.module.scss';

const jost = Jost({ subsets: ['latin'] });

/** Each creature of the cube that is in this world, by its drawing, with how long until it is out and the way to it. */
export async function CreaturesPage() {
  const wakings = await Promise.all(
    CREATURES.map(async (creature) => wakingOf(creature)),
  );
  const cube = <Link href="/cube">{COPY.cube}</Link>;
  return (
    <main className={cx(classes['page'], jost.className)}>
      <header>
        <h1>{COPY.title}</h1>
        <p>{fillSlots(COPY.intro, { cube })}</p>
      </header>
      {wakings.length === 0 ? (
        <section>
          <p>{COPY.none}</p>
        </section>
      ) : (
        <CreaturesThere {...{ wakings }} />
      )}
    </main>
  );
}
