import { cx } from '@/kernel/shared/lib/class-names';

import { FONT_CLASSES } from '../config/fonts';
import COPY from '../config/messages/en.json';
import { HowItWorks } from './how-it-works';
import { RaceStage } from './race-stage';
import { RealOrMadeUp } from './real-or-made-up';
import classes from './tsim-demo.module.scss';

export function TsimDemoPage() {
  return (
    <main className={cx(classes['page'], FONT_CLASSES)}>
      <RaceStage label={COPY.canvas} />
      <HowItWorks />
      <RealOrMadeUp />
    </main>
  );
}
