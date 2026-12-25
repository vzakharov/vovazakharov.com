import type { Beside, Sight, Visit } from '../../visit';
import classes from './dock.module.scss';

type DockProps = {
  sight: Sight;
  visit: Visit | null;
};

/** What can be done in the hall without touching a machine. */
export function Dock({ sight, visit }: DockProps) {
  const { playing, beside, isMuted, games } = sight;
  const isOut = playing === 'you';
  const lay = (what: Beside) => () => {
    visit?.lay(beside === what ? 'nothing' : what);
  };
  return (
    <div className={classes['dock']} data-own>
      {isOut ? (
        <button type="button" onClick={visit?.leave}>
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
          {games.length > 0 && (
            <button
              type="button"
              aria-expanded={beside === 'tickets'}
              onClick={lay('tickets')}
            >
              Your tickets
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
