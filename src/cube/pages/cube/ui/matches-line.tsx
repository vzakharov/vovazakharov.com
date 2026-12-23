import { fillSlots } from '@/kernel/shared/i18n';

import type COPY from '../config/messages/en.json';
import type { MatchesPrompt } from '../lib/matches-prompt';
import { Cubles } from './cubles-mark';

/** The lines about matches, and why the world refuses. */
export type MatchesCopy = (typeof COPY)['matches'];

type MatchesLineProps = {
  prompt: MatchesPrompt;
  copy: MatchesCopy;
  /** What cubles are called. */
  cubles: string;
};

/** The line of `prompt`, its price in cubles. */
export function MatchesLine({ prompt, copy, cubles }: MatchesLineProps) {
  if (prompt.says === 'refused') return copy.refused[prompt.why];
  if (prompt.says === 'strike') return copy.strike;
  return fillSlots(copy[prompt.says], {
    price: <Cubles sum={prompt.price} label={cubles} />,
  });
}
