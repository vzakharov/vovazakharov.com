/**
 * Tells which part of `LANGUAGE_VERSION` a change to the language or the engine
 * needs raised, by the games that the sentences in `version.sentences.json`
 * gave in the version that file is written for. `FINGERPRINTS=anew` writes it
 * for the version there is now, unless that is one the change may not have.
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { z } from 'zod';

import { pathHash } from '@/dice/shared/roll';

import { TICKS } from '../../design';
import { bodiesSeen, type Tell } from '../../engine';
import type { Part } from '../../grammar';
import { PARTS } from '../../grammar/index.test-only';
import { designsOf, everyAct } from './designs';
import { fidgeting } from './fidgeting.test-kit';
import { type Bare, bareOf } from './outcome';
import { runOf } from './run';
import { type Act, completeScript, readScript, spellScript } from './script';
import { LANGUAGE_VERSION } from './version';

// test-reads: src/arcade/entities/game/act/model/version.sentences.json

const HERE = 'src/arcade/entities/game/act/model';
const HELD_IN = 'version.sentences.json';
const TAKE_ANEW = `FINGERPRINTS=anew pnpm test ${HERE}/version.test.ts`;

/** The fingerprints of a sentence's designs and of a play of them. */
const printsSchema = z.object({
  design: z.number().int(),
  play: z.number().int(),
});
type Prints = z.infer<typeof printsSchema>;

const heldSchema = z.object({
  version: z.object({ major: z.number().int(), minor: z.number().int() }),
  /** Null for one whose fingerprints are yet to be taken. */
  sentences: z.record(z.string(), printsSchema.nullable()),
});

const file = new URL(HELD_IN, import.meta.url);
const held = heldSchema.parse(JSON.parse(readFileSync(file, 'utf8')));

const hash = pathHash('0');

/** What of a design no play goes by: the critic reads the one, and the card the other. */
const UNPLAYED = ['leads', 'why'];
/** What of it says how bodies go about the game, and not which game it is. */
const MANNERS = ['pack'];
const UNTOLD = new Set([...UNPLAYED, ...MANNERS]);

/**
 * The fingerprint of `value`, blind to the order of its fields and to those
 * that hold nothing: a new word may bring designs and worlds a field that those
 * without the word have no use for.
 */
const printOf = (value: unknown): number =>
  hash(
    JSON.stringify(value, (_, field: unknown) => {
      const isObject = typeof field === 'object' && field !== null;
      if (!isObject || Array.isArray(field)) return field;
      const fields = Object.entries(field).filter(
        ([name, one]) =>
          !UNTOLD.has(name) && one !== 0 && one !== false && one !== null,
      );
      return Object.fromEntries(
        fields.toSorted(([one], [other]) => (one < other ? -1 : 1)),
      );
    }),
  );

/** How many ticks of a game are played for its fingerprint. */
const PLAYED = 20 * TICKS;

/** A play by somebody who fidgets: all that happens in it and what there is to see each second, and the acts it came to. */
function playOf(acts: readonly Bare[]) {
  const run = runOf(acts, 5);
  const hands = fidgeting(11);
  const told: unknown[] = [];
  const met = new Set<Bare>();
  for (let tick = 0; tick < PLAYED && !run.isLost(); tick += 1) {
    const tell: Tell = (...what) => {
      told.push([tick, ...what]);
    };
    if (run.standing().status === 'playing') run.tick(hands(tick), tell);
    else run.goOn(tell);
    const { act, board } = run.now();
    met.add(act);
    if (tick % TICKS > 0) continue;
    const tiles = board.tiles.subarray(0, act.game.cells);
    told.push([tiles.join(''), bodiesSeen(board), run.standing()]);
  }
  return { told, met };
}

type Said = {
  text: string;
  /** Its acts and what is behind their doors. */
  acts: readonly Act[];
  prints: Prints;
  /** Whether its play came to a second act, and to what is behind a door. */
  isPast: Record<'act' | 'door', boolean>;
};

/** What `text` says; null where the language has no such sentence, or spells it otherwise. */
function saidBy(text: string): Said | null {
  const script = completeScript(readScript(text));
  if (!('acts' in script) || spellScript(script) !== text) return null;
  const designs = designsOf(script);
  if (designs === null) return null;
  const acts = bareOf(designs);
  const { told, met } = playOf(acts);
  return {
    text,
    acts: everyAct(script.acts),
    prints: {
      design: printOf(everyAct(designs).map(({ design }) => design)),
      play: printOf(told),
    },
    isPast: {
      act: acts.slice(1).some((act) => met.has(act)),
      door: [...met].some((act) => !acts.includes(act)),
    },
  };
}

const said = new Map(
  Object.keys(held.sentences).map((text) => [text, saidBy(text)]),
);
const all = [...said.values()].filter((one) => one !== null);

/** The words of `parts`, each after its part, since a few are of two. */
const wordsOf = (parts: Readonly<Record<Part, readonly string[]>>): string[] =>
  Object.entries(parts).flatMap(([part, words]) =>
    words.map((word) => `${part} ${word}`),
  );

const wordsIn = (sentences: readonly Said[]): Set<string> =>
  new Set(
    sentences.flatMap(({ acts }) =>
      acts.flatMap(({ genome }) =>
        wordsOf({
          aim: [genome.aim],
          by: genome.chain,
          against: genome.perils,
          with: genome.twists,
          as: [genome.control],
          in: [genome.plan],
        }),
      ),
    ),
  );

const { version, sentences: before } = held;
const since = `${String(version.major)}.${String(version.minor)}`;
const isMajorRaised = LANGUAGE_VERSION.major > version.major;
const isRaised =
  isMajorRaised ||
  (LANGUAGE_VERSION.major === version.major &&
    LANGUAGE_VERSION.minor > version.minor);

/** The sentences said before that `isChanged` finds changed, by the fingerprints they had and have; null for one that cannot be read. */
const changed = (
  isChanged: (then: Prints, now: Prints | null) => boolean,
): string[] =>
  Object.entries(before).flatMap(([text, prints]) => {
    const now = said.get(text)?.prints ?? null;
    return prints !== null && isChanged(prints, now) ? [`  ${text}`] : [];
  });
const saidAnew = changed((then, now) => now?.design !== then.design);
const playedAnew = changed((then, now) => now?.play !== then.play);
const isBroken = saidAnew.length > 0 && !isMajorRaised;
const isStale = playedAnew.length > 0 && !isRaised;

const oldWords = wordsIn(all.filter(({ text }) => before[text] !== null));
const newWords = wordsOf(PARTS).filter((word) => !oldWords.has(word));
const words = wordsIn(all);
const isUntold =
  newWords.length > 0 &&
  !(isRaised && newWords.every((word) => words.has(word)));

describe('the version of the language', () => {
  it('has another major part once a sentence said before says another game', () => {
    assert.ok(
      !isBroken,
      [
        `These no longer say the game they said in ${since}, or any:`,
        ...saidAnew,
        'Undo the change; or raise the major part of LANGUAGE_VERSION, at the cost of every',
        'table of scores there is, and take the fingerprints anew:',
        `  ${TAKE_ANEW}`,
      ].join('\n'),
    );
  });

  it('is another once a sentence said before plays otherwise', () => {
    assert.ok(
      !isStale,
      [
        `These no longer play as they did in ${since}:`,
        ...playedAnew,
        'Undo the change; or raise the minor part of LANGUAGE_VERSION, for browsers to look',
        'for their games again, and take the fingerprints anew:',
        `  ${TAKE_ANEW}`,
      ].join('\n'),
    );
  });

  it('is another once there is a new word, which a sentence here says', () => {
    assert.ok(
      !isUntold,
      [
        `New in the language since ${since}: ${newWords.join(', ')}.`,
        'Raise the minor part of LANGUAGE_VERSION, unless the major one is raised, add to',
        `${HERE}/${HELD_IN}`,
        'a sentence that says it, null for its fingerprints, and take them:',
        `  ${TAKE_ANEW}`,
      ].join('\n'),
    );
  });

  it('is the one the fingerprints are of', () => {
    assert.ok(
      !isBroken && !isStale && !isUntold,
      `The fingerprints of ${since} stand`,
    );
    const unread = [...said].flatMap(([text, one]) => (one ? [] : [text]));
    assert.deepEqual(unread, [], `Sentences that say no game in ${HELD_IN}`);
    const sentences = Object.fromEntries(
      all.map(({ text, prints }) => [text, prints]),
    );
    const anew = { version: LANGUAGE_VERSION, sentences };
    if (process.env['FINGERPRINTS'] === 'anew') {
      writeFileSync(file, `${JSON.stringify(anew, null, 2)}\n`);
      return;
    }
    assert.deepEqual(anew, held, `Take the fingerprints: ${TAKE_ANEW}`);
  });
});

describe('the sentences it is told by', () => {
  it('are played past a first act, behind a door, and easier and harder than the dice have it', () => {
    assert.ok(all.some(({ isPast }) => isPast.act));
    assert.ok(all.some(({ isPast }) => isPast.door));
    const heats = all.flatMap(({ acts }) => acts.map(({ heat }) => heat));
    assert.ok(Math.min(...heats) < 1 && Math.max(...heats) > 1);
  });
});
