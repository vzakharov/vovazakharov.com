import { Suspense, use } from 'react';

import type { OwnScore } from '@/arcade/widgets/machine';

import type { WithGames, WithVisit } from '../../../visit';
import { titleOf } from '../lib/titles';
import { Ticket } from './ticket';
import classes from './tickets.module.scss';

const YOURS = 'Your games';

const PLACES = ['1st', '2nd', '3rd'];

const placeSaid = (outdoneBy: number): string =>
  PLACES[outdoneBy] ?? `${String(outdoneBy + 1)}th`;

type OwnTicketProps = WithVisit & { own: OwnScore };

/** A ticket for a score everybody sees, which has the machine in front hold its game. */
function OwnTicket({ own, visit }: OwnTicketProps) {
  const { text, score, outdoneBy, floor, isOfOld } = own;
  const title = use(titleOf(text).title);
  const say = () => {
    visit?.lay('nothing');
    visit?.say(text);
  };
  return (
    <Ticket
      title={title ?? text}
      isGold={outdoneBy === 0}
      onUse={title === null ? null : say}
    >
      <span>{floor === null ? 'Arcade' : `Floor ${String(floor)}`}</span>
      <span>
        {placeSaid(outdoneBy)} · {score}
      </span>
      {isOfOld && <em>Set before the rules changed</em>}
    </Ticket>
  );
}

type TicketsProps = WithGames &
  WithVisit & {
    /** The scores everybody sees of whoever is here. */
    scores: readonly OwnScore[];
  };

/** A ticket for every table they are on, and for every game played here, which takes whoever holds it back to its machine. */
export function Tickets({ games, scores, visit }: TicketsProps) {
  return (
    <aside className={classes['tickets']} aria-label={YOURS} data-own>
      <button
        type="button"
        className={classes['away']}
        onClick={() => visit?.lay('nothing')}
      >
        Put them away
      </button>
      {scores.length > 0 && (
        <section>
          <h2>Your high scores</h2>
          <p>Here and in the cube, where everybody sees them.</p>
          <ul>
            {scores.map((own) => (
              <Suspense key={own.table}>
                <OwnTicket {...{ own, visit }} />
              </Suspense>
            ))}
          </ul>
        </section>
      )}
      {games.length > 0 && (
        <section>
          <h2>Your tickets</h2>
          <p>One for every game you played here. Only this browser has them.</p>
          <ul>
            {games.map(({ text, title, nth, best, isFeat }) => (
              <Ticket
                key={text}
                {...{ title }}
                isGold={isFeat}
                onUse={() => {
                  visit?.lay('nothing');
                  if (nth === null) visit?.say(text);
                  else visit?.back(nth);
                }}
              >
                <span>{nth === null ? 'Rewired' : `No. ${String(nth)}`}</span>
                <span>Best {best}</span>
                {isFeat && <em>★ The expert never won this</em>}
              </Ticket>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
