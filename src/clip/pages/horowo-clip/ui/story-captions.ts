import type { Ranged, WithText } from '@/kernel/shared/typings';

import { STORY_SPAN } from '@/clip/shared/film';
import type { Pen } from '@/clip/shared/ink';
import { widthOf, writePlain } from '@/clip/shared/lettering';
import { LYRIC_LINES } from '@/clip/shared/score';

import { STORY_PALETTE } from './palette-story';
import { sectionNamed } from './stand-in';
import { STORY_FRAME } from './story-tv';

/** One sung word as the captions set it, or a syllable of one, set flush against the next. */
type Caption = Ranged & WithText & { runsOn?: true };

// Where the words sit under the set, in the story's frame: the first row's
// top, how wide a row may run, and the lettering's size.
const TOP = 1450;
const ROW_WIDTH = 960;
const LETTER = 74;
const LEADING = 1.6;
const SPACE = 0.55 * LETTER;
// A line shows this long before its first word, and holds this long past its
// last when the next is not yet due.
const LEAD = 0.25;
const HOLD = 1.2;

const SET = { letterHeight: LETTER, jitter: 0.35, seed: 140 } as const;

// «нуть» of «лопнуть», which takes «сдохнуть»'s place, from where the vocal
// stem opens on its second syllable.
const NUT = 44.1;

/** The story's own words for the song's: «лопнуть», lit a syllable at a time, and «Как всё же хорошо». */
const RESPELT: Readonly<Record<string, (word: Caption) => Caption[]>> = {
  сдохнуть: ({ from, to }) => [
    { text: 'лоп', from, to: NUT, runsOn: true },
    { text: 'нуть', from: NUT, to },
  ],
  'Как,': (word) => [{ ...word, text: 'Как' }],
  'сука,': (word) => [{ ...word, text: 'всё же' }],
};

const respelt = (word: Caption): Caption[] =>
  RESPELT[word.text]?.(word) ?? [word];

const { to: chorusEnd } = sectionNamed('chorus');

/**
 * Each line's words through the chorus, from the story's opening «не» on:
 * the chant after it goes uncaptioned.
 */
const LINES: ReadonlyArray<readonly Caption[]> = LYRIC_LINES.filter(
  ({ words: [first] }) => (first?.from ?? Infinity) < chorusEnd,
)
  .map((line) =>
    line.words
      .filter(({ from }) => from >= STORY_SPAN.from)
      .flatMap((word) => respelt(word)),
  )
  .filter((words) => words.length > 0);

/** When the last caption leaves the screen, its line held past its last word. */
export const CAPTIONS_END = (LINES.at(-1)?.at(-1)?.to ?? 0) + HOLD;

/** The line on screen at `t`, if any. */
function lineAt(t: number): readonly Caption[] | undefined {
  const n = LINES.findLastIndex(
    ([first]) => (first?.from ?? Infinity) - LEAD <= t,
  );
  const line = LINES[n];
  if (!line) return undefined;
  const nextFrom = LINES[n + 1]?.[0]?.from ?? Infinity;
  const end = Math.min(nextFrom - LEAD, (line.at(-1)?.to ?? t) + HOLD);
  return t < end ? line : undefined;
}

/** A word's width, and the gap after it: none after a syllable, or a word running into the next on a hyphen. */
const widthsOf = (word: Caption): [number, number] => [
  widthOf(word.text, SET),
  word.runsOn || word.text.endsWith('-') ? 0 : SPACE,
];

/** `words` broken into rows no wider than `ROW_WIDTH`, each with its width. */
function rowsOf(
  words: readonly Caption[],
): Array<{ words: Caption[]; width: number }> {
  const rows: Array<{ words: Caption[]; width: number }> = [];
  let gapBefore = 0;
  for (const word of words) {
    const [width, gap] = widthsOf(word);
    const row = rows.at(-1);
    if (row && row.width + gapBefore + width <= ROW_WIDTH) {
      row.words.push(word);
      row.width += gapBefore + width;
    } else rows.push({ words: [word], width });
    gapBefore = gap;
  }
  return rows;
}

const colourAt = ({ from, to }: Caption, t: number): string => {
  if (t < from) return STORY_PALETTE.coming;
  return t < to ? STORY_PALETTE.singing : STORY_PALETTE.sung;
};

/**
 * The sung words under the set, for a story watched muted first: the line
 * being sung in the clip's marker hand, centred a row at a time, each word
 * lit as it is sung and dim until then.
 */
export function storyCaptions(pen: Pen): void {
  const { playhead: t } = pen;
  const line = lineAt(t);
  if (!line) return;
  for (const [r, row] of rowsOf(line).entries()) {
    let x = (STORY_FRAME.width - row.width) / 2;
    for (const word of row.words) {
      const [width, gap] = widthsOf(word);
      writePlain(pen, word.text, {
        ...SET,
        x,
        y: TOP + r * LETTER * LEADING,
        weight: 0.13,
        color: colourAt(word, t),
      });
      x += width + gap;
    }
  }
}
