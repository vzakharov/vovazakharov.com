import type { Hold } from '../../hands';
import classes from './panel.module.scss';

const STICK: Hold = 'stick';
const BUTTON: Hold = 'button';

/** What has come of a machine here, and what is on. */
export type Marked = {
  /** Whether somebody here won what the expert never did. */
  isFeat: boolean;
  isPlayed: boolean;
};

type PanelProps = Marked & {
  /** Undefined until the page is awake. */
  onPlay: (() => void) | undefined;
};

const PRESS = 'The machine’s button: press to play';

export function Panel({ onPlay, isFeat, isPlayed }: PanelProps) {
  return (
    <>
      <div className={classes['panel']}>
        <div className={classes['shine']} data-lit />
        <div className={classes['stick']} data-hold={STICK}>
          <div className={classes['washer']} />
        </div>
        <p className={classes['plate']} data-feat={isFeat || undefined}>
          {isFeat ? (
            <>
              <b>★ You won this.</b> The expert never did.
            </>
          ) : (
            <>
              <b>1 player</b>
              {isPlayed ? (
                <>
                  <span className={classes['byKeys']}>Space is the button</span>
                  <span className={classes['byKeys']}>Esc walks away</span>
                </>
              ) : (
                <>
                  <span className={classes['byKeys']}>Space plays</span>
                  <span className={classes['byKeys']}>← → walk</span>
                  <span className={classes['byTouch']}>Press to play</span>
                  <span className={classes['byTouch']}>Swipe to walk</span>
                </>
              )}
            </>
          )}
        </p>
        <button
          type="button"
          className={classes['press']}
          data-hold={BUTTON}
          aria-label={PRESS}
          onClick={onPlay}
        >
          <i />
        </button>
      </div>
      <div className={classes['shaft']} />
      <div className={classes['ball']} />
    </>
  );
}
