import classes from './footage-marks.module.scss';

type FootageMarksProps = { rec: string };

/** What a camera puts over its footage, laid over the picture beside it: its lines, and `rec`, that it records. */
export const FootageMarks = ({ rec }: FootageMarksProps) => (
  <p className={classes['marks']} aria-hidden>
    {rec}
  </p>
);
