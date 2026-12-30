import type { Beside, Visited } from '../../../visit';
import classes from './dock.module.scss';

type DockProps = Visited & {
  /** Whether there is a ticket to be shown. */
  hasTickets: boolean;
};

/** What can be done in the hall without touching a machine. */
export function Dock({ seen, visit, hasTickets }: DockProps) {
  const { playing, beside, isMuted } = seen;
  const isOut = playing === 'you';
  const lay = (what: Beside) => () => {
    visit?.lay(beside === what ? 'nothing' : what);
  };
  return (
    <div className={classes['dock']} data-own>
      {isOut ? (
        <button type="button" onClick={visit?.walkAway}>
          Walk away
        </button>
      ) : (
        <>
          <button type="button" onClick={visit?.goFar}>
            Run far down
          </button>
          <button
            type="button"
            className={classes['opener']}
            aria-expanded={beside === 'insides'}
            onClick={lay('insides')}
          >
            Open it up
          </button>
          {hasTickets && (
            <button
              type="button"
              aria-expanded={beside === 'tickets'}
              onClick={lay('tickets')}
            >
              Your games
            </button>
          )}
        </>
      )}
      <button
        type="button"
        aria-pressed={isMuted}
        onClick={() => visit?.mute(!isMuted)}
      >
        {isMuted ? 'Sound is off' : 'Sound is on'}
      </button>
    </div>
  );
}
