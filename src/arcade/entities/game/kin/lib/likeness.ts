import type { Genome } from '../../grammar';

/** How much a gene makes a game what it is, by the part it stands in. */
const WEIGHTS: Record<keyof Genome, number> = {
  aim: 3,
  chain: 2,
  control: 2,
  perils: 1,
  twists: 1,
  plan: 0.5,
};

type Weighed = keyof typeof WEIGHTS;
const WEIGHED = Object.keys(WEIGHTS).filter((name): name is Weighed =>
  Object.hasOwn(WEIGHTS, name),
);

const genesOf = (genome: Genome, part: Weighed): readonly string[] => {
  const said = genome[part];
  return typeof said === 'string' ? [said] : said;
};

/** How alike two games are: what they share out of all there is in either, from 0 to 1. */
export function likenessOf(one: Genome, other: Genome): number {
  let [shared, all] = [0, 0];
  for (const part of WEIGHED) {
    const mine = new Set(genesOf(one, part));
    const theirs = new Set(genesOf(other, part));
    const weight = WEIGHTS[part];
    shared += weight * mine.intersection(theirs).size;
    all += weight * mine.union(theirs).size;
  }
  return shared / all;
}
