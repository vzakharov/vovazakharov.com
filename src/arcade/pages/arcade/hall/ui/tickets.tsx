import type { Played } from '@/arcade/features/shelf';

import type { Visit } from '../../visit';
import classes from './tickets.module.scss';

const PLAYED = 'The games you played';

type TicketsProps = { games: readonly Played[]; visit: Visit | null };

/** A ticket for every game played here, which takes whoever holds it back to its machine. */
export function Tickets({ games, visit }: TicketsProps) {
  return (
    <aside className={classes['tickets']} aria-label={PLAYED} data-own>
      <header>
        <h2>Your tickets</h2>
        <button type="button" onClick={() => visit?.lay('nothing')}>
          Put them away
        </button>
      </header>
      <p>One for every game you played here. Only this browser has them.</p>
      <ul>
        {games.map(({ text, title, nth, best, isFeat }) => (
          <li key={text}>
            <button
              type="button"
              data-feat={isFeat || undefined}
              onClick={() => {
                visit?.lay('nothing');
                if (nth === null) visit?.say(text);
                else visit?.back(nth);
              }}
            >
              <b>{title}</b>
              <span>{nth === null ? 'Rewired' : `No. ${String(nth)}`}</span>
              <span>Best {best}</span>
              {isFeat && <em>★ The expert never won this</em>}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
