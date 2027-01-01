import { pick } from '@/kernel/shared/lib/collections';

import type { SignKind } from '@/cube/entities/world';
import type { AtlasCopy } from '@/cube/features/atlas';

import type { COPY } from '../../../copy';
import type { Selling } from '../../../room';
import type { QualityWay } from '../../../scene';
import type { PillCopy, Way } from '../../reach';

/** The words of every hint. */
export type HintsCopy = {
  /** The hint for each way, a sign's and a pill's taking its place first. */
  ways: Record<Way | QualityWay, string>;
  /** The lines shown by a pill in reach and by one in the hand. */
  pill: PillCopy;
  /** The lines about a matchbox, a mannequin and the match between them. */
  matches: (typeof COPY)['matches'];
  /** The line shown by a closed door the hand would open. */
  door: (typeof COPY)['door'];
  /** A for-sale room's sign, hint and offer. */
  offer: Selling['copy'];
  /** Why the world did not do what the player asked. */
  denials: (typeof COPY)['denials'];
  /** The hints a touch screen words as taps, in place of the keys'. */
  tapped: (typeof COPY)['tapped'];
  /** The map's names and lines. */
  atlas: AtlasCopy;
  /** What is said of talking to other players. */
  talk: (typeof COPY)['talk'];
  /** What is said of other players' voices. */
  voices: (typeof COPY)['voices'];
  /** The lines about a cubon, and what is said round one in the hands. */
  cubon: (typeof COPY)['cubon'];
  /** The lines about a creature that came alive out of the player's own drawing. */
  waking: (typeof COPY)['waking'];
};

/** The hints as keys are pressed for them, or, by `touch`, as taps are. */
export function hintsWorded(
  touch: boolean,
  {
    ways,
    pill,
    matches,
    door,
    offer,
    denials,
    tapped,
    atlas,
    talk,
    voices,
    cubon,
    waking,
  }: HintsCopy,
) {
  const keyed = {
    ways,
    pill,
    matches: { ...matches, refused: denials, away: null },
    door,
    offer,
    atlas,
    talk,
    voices,
    cubon,
    waking,
    /** What a question's answers are pressed by. */
    answers: { yes: 'Y', no: 'N' },
  };
  if (!touch) return keyed;
  return {
    // A phone has no Shift, so the run's key goes untold on one.
    ways: { ...ways, ...tapped.ways, run: '' },
    pill: { ...pill, ...tapped.pill },
    matches: { ...keyed.matches, ...tapped.matches },
    door: { ...door, ...tapped.door },
    offer: { ...offer, ...tapped.offer },
    atlas: { ...atlas, ...tapped.atlas },
    talk: { ...talk, notes: { ...talk.notes, ...tapped.talk } },
    voices: { ...voices, ...tapped.voices },
    cubon: { ...cubon, ...tapped.cubon },
    waking,
    ...pick(tapped, 'answers'),
  };
}

export type WithHints = { hints: ReturnType<typeof hintsWorded> };

/** What a press of the hand would do: to the sign in reach, or to a door, or by the way. */
type Pressing = {
  inReach: SignKind | null;
  atDoor: boolean;
  way: Way | QualityWay | null;
};

/** The line for what a press does where no pill is in question. */
export function pressHint(
  { offer, door, ways }: WithHints['hints'],
  { inReach, atDoor, way }: Pressing,
): string {
  if (inReach === 'yours') return offer.hintYours;
  if (inReach === 'theirs') return offer.hintTheirs;
  if (inReach !== null) return offer.hint;
  if (atDoor) return door.open;
  return way === null ? '' : ways[way];
}
