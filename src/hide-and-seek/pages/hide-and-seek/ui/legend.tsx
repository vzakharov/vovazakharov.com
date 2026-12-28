import { cx } from '@/kernel/shared/lib/class-names';

import type COPY from '../config/messages/en.json';
import classes from './legend.module.scss';

type LegendCopy = (typeof COPY)['legend'];

type Mark = keyof LegendCopy;

const MARKS = [
  'you',
  'comes',
  'hides',
  'own',
  'door',
  'portal',
  'shut',
  'seen',
] as const satisfies readonly Mark[];

/** The marks nobody can start without. */
const SHORT: readonly Mark[] = ['you', 'comes', 'hides', 'door', 'portal'];

type LegendProps = {
  copy: LegendCopy;
  /** Only the names, and only of what one must know to start. */
  isShort?: boolean;
};

/** What the colours of the map mean. */
export function Legend({ copy, isShort = false }: LegendProps) {
  const marks = isShort ? SHORT : MARKS;
  return (
    <ul className={cx(classes['legend'], isShort && classes['short'])}>
      {marks.map((mark) => {
        const said: { name: string; more?: string } = copy[mark];
        const { name, more } = said;
        return (
          <li key={mark}>
            <i className={classes[mark]} aria-hidden />
            {isShort || more === undefined ? name : `${name}, ${more}`}
          </li>
        );
      })}
    </ul>
  );
}
