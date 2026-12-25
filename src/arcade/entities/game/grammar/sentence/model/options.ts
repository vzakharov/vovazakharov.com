import type { Rolls } from '@/arcade/shared/rolls';

import { linksFor, startOn } from '../../compile';
import { settingsOf } from '../../finish';
import { AIMS, type LinkGene, PERILS, TWISTS } from '../../genes';
import { complete, type Said } from './invent';
import type { Part, PARTS } from './sentence';

/** What each part of a sentence could say, the rest of it standing as it is. */
export type Options = {
  readonly [P in Part]: ReadonlyArray<(typeof PARTS)[P][number]>;
};

/** The links that could stand last in `chain`, or next where something more has to. */
function lastLinks(
  aim: (typeof AIMS)[number],
  chain: readonly LinkGene[],
  rolls: Rolls,
): readonly LinkGene[] {
  const { draft, link } = startOn(aim, rolls, 1);
  let fits = linksFor(draft);
  for (const gene of chain) {
    if (!link(gene)) return fits;
    if (draft.need.need === 'nothing') return fits;
    fits = linksFor(draft);
  }
  return fits;
}

/** What could be said in each part of `said`: what its writer is shown to choose from. */
export function optionsFor(said: Said, rolls: Rolls): Options {
  const none: Options = {
    aim: AIMS,
    by: [],
    against: [],
    with: [],
    as: [],
    in: [],
  };
  const { aim, chain, perils, twists, control } = said;
  if (aim === null) return none;
  const by = lastLinks(aim, chain ?? [], rolls);
  const whole = complete(
    { ...said, perils: [], twists: [], control: null, plan: null },
    rolls,
  );
  if ('gene' in whole) return { ...none, by };
  const { draft, link, peril, twist, isFitting } = startOn(aim, rolls, 1);
  for (const gene of whole.chain) link(gene);
  const against = PERILS.filter((gene) => isFitting.peril(gene));
  for (const gene of perils ?? []) peril(gene);
  const odd = TWISTS.filter((gene) => isFitting.twist(gene));
  for (const gene of twists ?? []) twist(gene);
  const settings = settingsOf(draft);
  return {
    aim: AIMS,
    by,
    against,
    with: odd,
    as: [...new Set(settings.map(([one]) => one))],
    in: [
      ...new Set(
        settings
          .filter(([one]) => control === null || one === control)
          .map(([, plan]) => plan),
      ),
    ],
  };
}
