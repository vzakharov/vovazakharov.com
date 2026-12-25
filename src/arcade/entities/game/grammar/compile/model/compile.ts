import type { Rolls } from '@/arcade/shared/rolls';

import type { Design, WithDesign } from '../../../design';
import { AIM_WRITERS } from '../../aims';
import { CHANGE_LINKS } from '../../changes';
import { blankDraft, type Draft, type Link } from '../../draft';
import { finish, settingsOf } from '../../finish';
import {
  type AimGene,
  type ChangeGene,
  CHANGES,
  type Genome,
  type LayGene,
  LAYS,
  type LinkGene,
  type MoveGene,
  MOVES,
  type PerilGene,
  type TwistGene,
  type WithGenome,
} from '../../genes';
import { LAY_LINKS } from '../../lays';
import { PERIL_WRITERS } from '../../perils';
import { TWIST_WRITERS } from '../../twists';
import { MOVE_LINKS } from './moves';

function isOf<T extends string>(genes: readonly T[], gene: string): gene is T {
  const all: readonly string[] = genes;
  return all.includes(gene);
}

const isChange = (gene: LinkGene): gene is ChangeGene => isOf(CHANGES, gene);
const isMove = (gene: LinkGene): gene is MoveGene => isOf(MOVES, gene);
const isLay = (gene: LinkGene): gene is LayGene => isOf(LAYS, gene);

/** The links that answer what `draft` now lacks. */
export function linksFor(draft: Draft): readonly LinkGene[] {
  const { need } = draft;
  switch (need.need) {
    case 'nothing': {
      return [];
    }
    case 'change': {
      return CHANGES.filter((gene) => CHANGE_LINKS[gene].fits(draft, need));
    }
    case 'move': {
      return MOVES.filter((gene) => MOVE_LINKS[gene].fits(draft, need));
    }
    case 'lay': {
      return LAYS.filter((gene) => LAY_LINKS[gene].fits(draft, need));
    }
    default: {
      throw new TypeError(`Not a need: ${String(need satisfies never)}`);
    }
  }
}

/** Writes a link into `draft` where it fits; whether it does. */
function linked<Asked>(
  { fits, write }: Link<Asked>,
  draft: Draft,
  asked: Asked,
  rolls: Rolls,
): boolean {
  if (!fits(draft, asked)) return false;
  write(draft, asked, rolls);
  return true;
}

/**
 * A genome written into a draft gene by gene. Every gene throws dice under a
 * name of its own, so one gene more or fewer leaves the others' numbers alone.
 */
export type Writing = {
  draft: Draft;
  link: (gene: LinkGene) => boolean;
  peril: (gene: PerilGene) => boolean;
  twist: (gene: TwistGene) => boolean;
  /** Whether a gene could be written next. */
  isFitting: {
    peril: (gene: PerilGene) => boolean;
    twist: (gene: TwistGene) => boolean;
  };
};

export function startOn(aim: AimGene, rolls: Rolls, heat: number): Writing {
  const draft = blankDraft(rolls, heat);
  AIM_WRITERS[aim](draft, rolls.under(`aim/${aim}`));
  let links = 0;
  return {
    draft,
    link: (gene) => {
      const { need } = draft;
      const dice = rolls.under(`link/${String(links)}/${gene}`);
      links += 1;
      if (need.need === 'change' && isChange(gene)) {
        return linked(CHANGE_LINKS[gene], draft, need, dice);
      }
      if (need.need === 'move' && isMove(gene)) {
        return linked(MOVE_LINKS[gene], draft, need, dice);
      }
      if (need.need === 'lay' && isLay(gene)) {
        return linked(LAY_LINKS[gene], draft, need, dice);
      }
      return false;
    },
    peril: (gene) => {
      const { fits, write } = PERIL_WRITERS[gene];
      if (!fits(draft)) return false;
      write(draft, rolls.under(`peril/${gene}`));
      return true;
    },
    twist: (gene) => {
      const { fits, write } = TWIST_WRITERS[gene];
      if (!fits(draft)) return false;
      write(draft, rolls.under(`twist/${gene}`));
      return true;
    },
    isFitting: {
      peril: (gene) => PERIL_WRITERS[gene].fits(draft),
      twist: (gene) => TWIST_WRITERS[gene].fits(draft),
    },
  };
}

/** A genome, and what it came out as. */
export type Compiled = WithGenome & WithDesign;

/**
 * The game `genome` says, its numbers thrown from `rolls`, as hard as `heat`
 * has it; null where its genes do not make a sentence together.
 */
export function compile(genome: Genome, rolls: Rolls, heat = 1): Design | null {
  const { aim, chain, perils, twists, control, plan } = genome;
  const { draft, link, peril, twist } = startOn(aim, rolls, heat);
  const isSaid =
    chain.every((gene) => link(gene)) &&
    draft.need.need === 'nothing' &&
    perils.every((gene) => peril(gene)) &&
    twists.every((gene) => twist(gene));
  const isPlaced = settingsOf(draft).some(
    ([one, other]) => one === control && other === plan,
  );
  if (!isSaid || !isPlaced) return null;
  return finish(draft, control, plan, rolls.under('finish'));
}
