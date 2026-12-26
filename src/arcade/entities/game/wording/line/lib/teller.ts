import {
  type Design,
  type KindId,
  type Rule,
  type WithDesign,
  YOU,
} from '../../../design';
import type { Cast } from '../../casting';
import type { Act, Doing } from '../../reading';
import { say, type Slots, type Speaker } from '../../speech';
import { YOU_DO } from '../config/hands';
import { SAYS } from '../config/sayings';
import { GATHERS, HARMS } from '../config/verbs';
import { WAYS_TO_ASK } from '../config/voices';
import type { CardLine, Sign } from '../model/line';

export type Told = CardLine & { need: number };

/** What a line speaks of, by the names its pattern has for it. */
export type Named = Readonly<Record<string, KindId | readonly KindId[]>>;
export type Said = Readonly<Record<string, string | number>>;

export type Figures = ReadonlyArray<KindId | Sign>;

/** The most letters a line has: two rows beside the screen. */
const LONGEST_LINE = 68;

/** What a voice puts round an aim, at the most. */
const FRAME = 16;

/** Nothing is needed more than to know what is wanted. */
const WANTED = 10;

/** Whoever is telling a design's rules: what they are, and who is who in it. */
export type Teller = WithDesign & {
  cast: Cast;
  speaker: Speaker;
  tell: (
    need: number,
    figures: Figures,
    patterns: readonly string[],
    named?: Named,
    said?: Said,
  ) => Told;
  /** Tells what wins the round, `patterns` being orders. */
  want: (
    figures: Figures,
    patterns: readonly string[],
    named?: Named,
    said?: Said,
  ) => Told;
};

const lineOf = (need: number, figures: Figures, says: string): Told => ({
  need,
  shows: figures.map((figure) =>
    typeof figure === 'number' ? { kind: figure } : { sign: figure },
  ),
  says,
});

const subjectsOf = ({ subjects }: Cast, kinds: readonly KindId[]) =>
  kinds.flatMap((kind) => subjects[kind] ?? []);

const kindsIn = (named: Named): string => Object.values(named).join('/');

export function tellerOf(design: Design, cast: Cast, speaker: Speaker): Teller {
  const { at, meter } = cast.theme;
  const slotsOf = (named: Named, said: Said): Slots => ({
    at,
    meter,
    Y: subjectsOf(cast, [YOU]),
    ...Object.fromEntries(
      Object.entries(named).map(([slot, kinds]) => [
        slot,
        kinds === YOU ? 'YOU' : subjectsOf(cast, [kinds].flat()),
      ]),
    ),
    ...said,
  });
  return {
    design,
    cast,
    speaker,
    tell: (need, figures, patterns, named = {}, said = {}) =>
      lineOf(
        need,
        figures,
        say(speaker, {
          patterns,
          slots: slotsOf(named, said),
          room: LONGEST_LINE,
          of: kindsIn(named),
        }),
      ),
    want: (figures, patterns, named = {}, said = {}) => {
      const VP = say(speaker, {
        patterns,
        slots: slotsOf(named, said),
        room: LONGEST_LINE - FRAME,
      });
      const slots = { VP };
      const says = say(speaker, {
        patterns: WAYS_TO_ASK[speaker.english],
        slots,
        room: LONGEST_LINE,
      });
      return lineOf(WANTED, figures, says);
    },
  };
}

/** Whether `kind` comes of the button, whose line says all there is to it. */
export const isOfButton = (
  { design: { deed } }: Teller,
  kind: KindId,
): boolean => deed !== null && 'kind' in deed && deed.kind === kind;

const MET: Record<Exclude<Rule['terms'], 'row'>, Sign> = {
  any: 'meets',
  above: 'above',
  dashing: 'dash',
  behind: 'behind',
  'same-hue': 'colour',
  'other-hue': 'meets',
};

export function verbOf(
  { cast, speaker: { rolls } }: Teller,
  { who, whom, into, terms }: Doing,
): string {
  if (into !== null) return cast.turned(whom, into) ?? 'CHANGE';
  const known = cast.feud(who, whom);
  if (known !== null) return known;
  if (who === YOU && terms === 'above') return 'CRUSH';
  const [doer, done] = [cast.subjects[who], cast.subjects[whom]];
  const verbs =
    who === YOU
      ? GATHERS[done?.figure ?? 'person']
      : HARMS[doer?.figure ?? 'person'];
  return rolls.among(`verb/${String(who)}/${String(whom)}`, verbs);
}

/** Whether a thing is where it was laid until it is gone. */
function isStill({ kinds }: Design, kind: KindId): boolean {
  const shape = kinds[kind];
  return shape?.form === 'tile' && !shape.falls && shape.spreads === undefined;
}

export function actTold(teller: Teller, need: number, act: Act): Told {
  const { who, whom, into, terms, why, isFatal } = act;
  const { tell, design } = teller;
  if (terms === 'row') {
    const isRound = design.laws.pull === 'centre';
    const end = isRound ? 'together' : 'edge';
    const figures = [end, who, whom, end, 'gives', into ?? 'gone'] as const;
    const isPart = into === null && design.kinds[whom]?.form === 'tile';
    const [gone, done] = isRound
      ? [SAYS.ringsGone, SAYS.rings]
      : [SAYS.clears, SAYS.fills];
    const patterns = isPart ? gone : done;
    const said = { do: verbOf(teller, act) };
    return tell(need, figures, patterns, { W: who, K: whom }, said);
  }
  const met = [who, MET[terms], whom, 'gives'] as const;
  if (isFatal) {
    // What lies still is come to, and never comes.
    const [W, K] = isStill(design, who) ? [whom, who] : [who, whom];
    const figures = [W, MET[terms], K, 'gives', 'death'] as const;
    return tell(need, figures, SAYS.costs, { W, K });
  }
  const figures = [...met, into ?? 'gone'] as const;
  if (who === whom) {
    return into === null
      ? tell(need, figures, SAYS.crashes, { K: whom })
      : tell(need, figures, SAYS.wrecks, { K: whom, Q: into });
  }
  const others = why === 'peril' ? SAYS.hinders : SAYS.helps;
  const patterns = isOfButton(teller, who) ? SAYS.yours : others;
  const said = { do: verbOf(teller, act) };
  return tell(
    need,
    figures,
    who === YOU ? YOU_DO[terms] : patterns,
    { W: who, K: whom },
    said,
  );
}
