import type { Titled } from '@/kernel/shared/typings';

import type { Rolls } from '@/arcade/shared/rolls';

import { type Aim, type Design, type KindId, YOU } from '../../../design';
import type { Cast } from '../../casting';
import { secondsOf } from '../../reading';
import { say, type Slots, type Speaker } from '../../speech';
import { titleOf } from '../../title';
import { LOST, WON } from '../config/calls';
import {
  FIRST_HALVES,
  MAKERS_PLACES,
  MAKERS_TRADES,
  SECOND_HALVES,
  YEARS,
} from '../config/makers';
import { WHO, WHOSE_FAULT, WHY, WHY_BY_AIM } from '../config/stories';

/** What a machine says of itself, besides how it is played. */
export type Glass = Titled & {
  /** Who made the machine, and the year its glass says. */
  maker: string;
  year: number;
  /** What the player is told it is all about, in a line or two. */
  story: readonly string[];
  /** What it says when a round is won, and when the game is lost. */
  won: string;
  lost: string;
};

/** The most letters there is room for in one line over the board, and in one of the story. */
const LONGEST_CALL = 30;
const LONGEST_STORY = 60;

/** What an aim is about, and what else it takes. */
function partiesOf(aim: Aim): ReadonlyArray<KindId | undefined> {
  if ('of' in aim) return [aim.of];
  if ('left' in aim) return [aim.left, aim.right];
  return 'from' in aim ? [aim.from, aim.to] : [];
}

/** How many it takes, or how long. */
function countOf(aim: Aim): number {
  if (aim.want === 'last') return secondsOf(aim.ticks);
  return 'count' in aim ? aim.count : 0;
}

function makerOf(rolls: Rolls): string {
  if (rolls.happens('far', 0.5)) {
    const second = rolls.among('second', SECOND_HALVES);
    return `${rolls.among('first', FIRST_HALVES)}${second}`;
  }
  const trade = rolls.among('trade', MAKERS_TRADES);
  return `${rolls.among('place', MAKERS_PLACES)} ${trade}`;
}

export function glassOf(design: Design, cast: Cast, speaker: Speaker): Glass {
  const { kinds, aim } = design;
  const { voice, rolls } = speaker;
  const { subjects, theme } = cast;
  const { at } = theme;
  const [of, and] = partiesOf(aim);
  const among = (name: string, ...roles: readonly string[]) => {
    const all = kinds.flatMap(({ role }, kind) =>
      roles.includes(role) ? [kind] : [],
    );
    return all.length === 0 ? undefined : rolls.among(name, all);
  };
  const foe = among('foe', 'foe');
  const feared = foe ?? among('feared', 'hazard');
  const about = of ?? among('about', 'quarry', 'ward') ?? feared ?? YOU;
  const subject = (kind: KindId) => subjects.filter((_, one) => one === kind);
  // One of many in the story, though there is never a second on the board.
  const you = subject(YOU).map((one) => ({ ...one, sole: false }));
  const slots: Slots = {
    at,
    Y: you,
    K: subject(about),
    Q: subject(and ?? about),
    F: subject(feared ?? about),
    n: countOf(aim),
  };
  const why = rolls.weighed('why', [
    [WHY_BY_AIM[aim.want], 5],
    [WHY, 2],
    [foe === undefined ? WHY : WHOSE_FAULT, 3],
  ]);
  const tell = (patterns: readonly string[], room: number): string =>
    say(speaker, { patterns, slots, room });
  return {
    title: titleOf(design, slots, rolls.under('title')),
    maker: makerOf(rolls.under('maker')),
    year: rolls.weighed('year', YEARS),
    story: [tell(WHO, LONGEST_STORY), tell(why, LONGEST_STORY)],
    won: tell(WON[voice], LONGEST_CALL),
    lost: tell(LOST[voice], LONGEST_CALL),
  };
}
