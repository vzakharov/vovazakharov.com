import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { setImmediate as turn } from 'node:timers/promises';

import { type Being, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import type { Rendering } from '@/cube/shared/lib/rendering';

import { atOnce } from '../../dsp';
import {
  bodiesHeard,
  type HeardBeing,
  type HeardBodies,
  type HeardShower,
} from './bodies';
import type { Begins, Following } from './follower';

type Heard = {
  strand: string;
  seconds: number;
  begins: Begins;
  ended: boolean;
};
type Source = {
  heard: Heard[];
  levels: Map<string, number>;
  gone: boolean;
};

/** A scape that writes down what is asked of it. */
function noted({ locked = false } = {}) {
  const sources: Source[] = [];
  const hushes: number[] = [];
  const following: Following = {
    follow: () => {
      if (locked) return null;
      const source: Source = { heard: [], levels: new Map(), gone: false };
      sources.push(source);
      return {
        place: ({ levels }) => {
          source.levels = new Map(Object.entries(levels));
        },
        play: (strand, { samples, rate }, begins = {}) => {
          assert.ok(samples.length > 0, 'played before it was made');
          const seconds = samples.length / rate;
          const heard = { strand, seconds, begins, ended: false };
          source.heard.push(heard);
          return () => {
            heard.ended = true;
          };
        },
        letGo: () => {
          source.gone = true;
        },
      };
    },
    hush: (left) => {
      hushes.push(left);
    },
  };
  return { sources, hushes, following };
}

const saying = (seconds: number): Rendering =>
  atOnce(1000, (rate) => new Float32Array(seconds * rate).fill(0.5));

const CRIES = {
  scream: () => saying(1.5),
  relief: () => saying(1),
};

const T = 1_700_000_000_000;

const being = (
  state: Being['state'],
  sidesOff = 1,
  rest: Partial<HeardBeing> = {},
): HeardBeing => ({
  id: 'a',
  seed: 7,
  from: { position: [0, 0, -sidesOff], sidesOff, walls: 0 },
  footing: 'tile',
  being: { state, since: T },
  gait: 0,
  ...rest,
});

const shower = (taken: boolean): HeardShower => ({
  id: 's',
  seed: 3,
  from: { position: [1, 0, 0], sidesOff: 1, walls: 0 },
  taken,
});

const NOTHING = { beings: [], showers: [] };

/** Resolves once no sound is being made: each piece waits its turn on a timer. */
async function allMade(): Promise<void> {
  if (!process.getActiveResourcesInfo().includes('Timeout')) return;
  await turn();
  await allMade();
}

describe('bodiesHeard', () => {
  let standingOne: ReturnType<typeof bodiesHeard> | undefined;
  const standing = (following: Following) => {
    const bodies = bodiesHeard(following, CRIES);
    standingOne = bodies;
    /** Asks again until everything asked for is made. */
    const settled = async (
      about: HeardBodies,
      nowMs: number,
      asks = 4,
    ): Promise<void> => {
      if (asks === 0) return;
      bodies.hear(about, nowMs);
      await allMade();
      await settled(about, nowMs, asks - 1);
    };
    return { ...bodies, settled };
  };
  /** How the scream of one lit at `T` begins for an ear that joins at `nowMs`. */
  const joining = async (nowMs: number): Promise<Begins | undefined> => {
    const { sources, following } = noted();
    const { settled, dispose } = standing(following);
    await settled({ beings: [being('lit')], showers: [] }, nowMs);
    dispose();
    const heard = sources[0]?.heard ?? [];
    return heard.find(({ strand }) => strand === 'voice')?.begins;
  };

  afterEach(() => {
    standingOne?.dispose();
  });

  it('screams, burns and catches fire on one source, the fire going round', async () => {
    const { sources, following } = noted();
    const { settled } = standing(following);
    await settled({ beings: [being('lit')], showers: [] }, T + 100);
    assert.equal(sources.length, 1);
    const heard = sources[0]?.heard ?? [];
    assert.deepEqual(heard.map(({ strand }) => strand).toSorted(), [
      'burst',
      'fire',
      'voice',
    ]);
    const fire = heard.find(({ strand }) => strand === 'fire');
    assert.equal(fire?.begins.loop, true);
  });

  it('has an ear that comes late come in on the scream everyone hears', async () => {
    const early = await joining(T + 300);
    const late = await joining(T + 1000);
    assert.equal(early?.into, 0);
    assert.ok(Math.abs((late?.into ?? 0) - 0.7) < 1e-6);
  });

  it('cuts the scream and the fire at the water, and hisses once', async () => {
    const { sources, following } = noted();
    const { settled } = standing(following);
    await settled({ beings: [being('lit')], showers: [] }, T + 100);
    await settled(
      {
        beings: [
          being('doused', 1, { being: { state: 'doused', since: T + 200 } }),
        ],
        showers: [],
      },
      T + 210,
    );
    const heard = sources[0]?.heard ?? [];
    const before = heard.slice(0, 3);
    assert.ok(before.every(({ ended }) => ended));
    const after = heard.slice(3);
    assert.deepEqual(after.map(({ strand }) => strand).toSorted(), [
      'burst',
      'voice',
    ]);
    assert.equal(sources[0]?.levels.get('fire'), 0);
  });

  it('puts a foot down at every whole footfall of the gait', async () => {
    const { sources, following } = noted();
    const { hear } = standing(following);
    const walkedTo = (gait: number): number => {
      hear({ beings: [being('hunting', 1, { gait })], showers: [] }, T);
      return (
        sources[0]?.heard.filter(({ strand }) => strand === 'steps').length ?? 0
      );
    };
    // Its first steps are asked for as it takes them, and made by the next.
    for (const gait of [0, 1, 2, 3, 4, 5]) walkedTo(gait);
    await allMade();
    const already = walkedTo(5.5);
    assert.deepEqual(
      [6, 6.5, 7, 7.9, 8].map((gait) => walkedTo(gait) - already),
      [1, 1, 2, 2, 3],
    );
    assert.equal(walkedTo(90) - already, 3, 'one lost and found has not run');
  });

  it('hushes the room for a revenant in it and for nobody else', () => {
    const { hushes, following } = noted();
    const { hear } = standing(following);
    hear({ beings: [being('hunting', 0.5)], showers: [] }, T);
    hear({ beings: [being('hunting', 1.5)], showers: [] }, T);
    hear({ beings: [being('lit', 0.5)], showers: [] }, T);
    const [near = 1, farther = 1, lit] = hushes;
    assert.ok(near < farther && farther < 1);
    assert.equal(lit, 1);
  });

  it('plays the lunge at once, made while it hunted', async () => {
    const { sources, following } = noted();
    const { hear, settled } = standing(following);
    await settled({ beings: [being('hunting')], showers: [] }, T);
    hear(
      {
        beings: [
          being('lunging', 0.6, { being: { state: 'lunging', since: T } }),
        ],
        showers: [],
      },
      T + 16,
    );
    assert.equal(sources[0]?.heard.at(-1)?.strand, 'burst');
  });

  it('keeps sixteen sources, the nearest, and lets go of whoever is gone', () => {
    const { sources, following } = noted();
    const { hear } = standing(following);
    const crowd = Array.from({ length: 30 }, (_, n) =>
      being('lit', 1 + n / 10, { id: String(n), seed: n }),
    );
    hear({ beings: crowd, showers: [] }, T);
    assert.equal(sources.length, 16);
    hear({ beings: crowd.slice(1), showers: [] }, T);
    assert.deepEqual(
      sources.map(({ gone }) => gone),
      [true, ...Array.from({ length: 16 }, () => false)],
    );
    hear(NOTHING, T);
    assert.ok(sources.every(({ gone }) => gone));
  });

  it('takes each screamer down in a crowd, and leaves one alone be', () => {
    const { sources, following } = noted();
    const { hear } = standing(following);
    const crowd = Array.from({ length: 12 }, (_, n) =>
      being('lit', 0.5, { id: String(n), seed: n }),
    );
    const loudest = () => sources[0]?.levels.get('voice') ?? 0;
    hear({ beings: crowd.slice(0, 1), showers: [] }, T);
    const alone = loudest();
    hear({ beings: crowd, showers: [] }, T);
    assert.ok(loudest() < alone);
    assert.ok(loudest() * Math.sqrt(12) < alone * 2.4);
  });

  it('turns a shower from the floor to whoever steps under it', async () => {
    const { sources, following } = noted();
    const { settled, hear } = standing(following);
    const levelOf = (strand: string) => sources[0]?.levels.get(strand) ?? 0;
    await settled({ beings: [], showers: [shower(false)] }, T);
    const tile = levelOf('tile');
    assert.equal(sources[0]?.heard.length, 2);
    assert.equal(levelOf('body'), 0);
    hear({ beings: [], showers: [shower(true)] }, T);
    assert.ok(levelOf('tile') < tile);
    assert.ok(levelOf('body') > 0);
  });

  it('burns a match once, lets it go out by itself, or cuts it blown out', async () => {
    const { sources, following } = noted();
    const { hear, settled } = standing(following);
    await settled({ ...NOTHING, struckAt: T }, T + 2000);
    const strands = () => sources[0]?.heard.map(({ strand }) => strand);
    assert.deepEqual(strands(), ['flame']);
    const burnt = T + MATCH_BURNS_FOR * 1000;
    hear({ ...NOTHING, struckAt: T }, burnt + 10);
    hear({ ...NOTHING, struckAt: T }, burnt + 30);
    assert.deepEqual(strands(), ['flame', 'end']);
    assert.equal(sources[0]?.heard[0]?.ended, true);
    hear({ ...NOTHING, struckAt: T + 20_000 }, T + 20_010);
    assert.equal(sources.length, 2);
    hear(NOTHING, T + 21_000);
    assert.equal(sources[1]?.gone, true);
  });

  it('plays nothing until the page may be heard', () => {
    const { sources, following } = noted({ locked: true });
    standing(following).hear({ beings: [being('lit')], showers: [] }, T);
    assert.equal(sources.length, 0);
  });
});
