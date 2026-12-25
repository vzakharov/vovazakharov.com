import type { Hand } from './hand';

/** Bodies on legs: the body says how a syllable opens, the legs what it goes on in. */
const legged: Hand = {
  writes: 'blocks',
  room: { consonants: 9, vowels: 5, codas: 3 },
  runs: 'right',
  turns: ['as is', 'aside'],
  onset: {
    places: {
      body: {
        knows: 17,
        of: [
          '03 00 40 43',
          '03 01 10 30 41 43',
          '00 03 43 40',
          '03 43 41 30 10 01 03',
          '00 03 43 40|20 23',
          '03 20 43',
          '00 22 40|03 43',
          '20 31 22 11 20|03 23 43|22 23',
          '00 40|20 23|03 43',
          '03 12 32 43|10 30',
          '03 02 11 22 23|22 31 42 43',
          '03 43|00 11 20 31 40',
          '03 13 10 40|13 43',
          '00 30 33|03 43',
          '03 43|01 10 30 41',
          '03 43|10 11 31 30',
          '00 20 23|03 43 42',
        ],
      },
    },
    plans: [[['body'], 1]],
    ink: [7, 16],
  },
  vowel: {
    places: {
      legs: {
        knows: 8,
        of: [
          '03 06|43 46',
          '23 26',
          '03 06 46 43',
          '03 06',
          '43 46',
          '23 26 46',
          '03 06|43 45 25',
          '23 14 25 34 23',
          '03 05 25 23',
          '43 46 26',
        ],
      },
    },
    plans: [[['legs'], 1]],
    ink: [4, 13],
  },
};

/** A few strokes of a brush each, crossing and falling, never closing. */
const brushed: Hand = {
  writes: 'syllables',
  room: { consonants: 9, vowels: 5, codas: 2 },
  runs: 'right',
  turns: ['as is', 'as is', 'aside'],
  letters: {
    places: {
      bar: { knows: 3, of: ['01 41', '11 41', '10 30', '00 40', '02 42'] },
      bar2: { knows: 2, of: ['03 43', '13 33', '06 46', '04 44'] },
      fall: {
        knows: 4,
        of: [
          '41 32 24 06',
          '20 23 14 06',
          '30 32 14 05',
          '41 43 34 16',
          '20 02',
          '40 04',
        ],
      },
      drop: {
        knows: 3,
        of: ['20 26', '30 35 26', '10 15 26 46', '10 14', '30 36', '20 25 16'],
      },
      tick: {
        knows: 3,
        of: ['00 02', '40 42', '00 11', '40 31', '23 45', '13 25', '33 46'],
      },
    },
    plans: [
      [['bar', 'fall'], 3],
      [['bar', 'drop'], 3],
      [['bar', 'fall', 'tick'], 4],
      [['bar', 'bar2', 'fall'], 3],
      [['bar', 'bar2', 'drop'], 3],
      [['bar', 'drop', 'tick'], 4],
      [['fall', 'tick'], 2],
      [['bar', 'drop', 'fall'], 2],
    ],
    ink: [6, 16],
  },
};

/** Blocks, a syllable to each, its sounds packed in a square. */
const stacked: Hand = {
  writes: 'blocks',
  room: { consonants: 9, vowels: 5, codas: 3 },
  runs: 'right',
  turns: ['as is', 'aside', 'over'],
  onset: {
    places: {
      part: {
        knows: 18,
        of: [
          '00 20 22',
          '20 00 02',
          '02 00 20 22',
          '02 10 22',
          '00 20|10 12',
          '00 22|20 02',
          '01 21|10 12',
          '20 02',
          '00 22',
          '00 02|20 22',
          '00 11 20|11 12',
          '00 02|01 21',
          '00 02|20 22|01 21',
          '00 12 20',
          '10 12',
          '10 01 12 21 10',
          '00 00|20 20|12 12',
          '01 21',
        ],
      },
    },
    plans: [[['part'], 1]],
    ink: [2, 9],
  },
  vowel: {
    places: {
      post: {
        knows: 5,
        of: ['40 46', '40 46|03 43', '40 43 03', '03 43 46', '03 43'],
      },
    },
    plans: [[['post'], 1]],
    ink: [4, 12],
  },
  coda: {
    places: {
      part: {
        knows: 6,
        of: [
          '14 26',
          '04 06 26',
          '05 25',
          '04 06 26 24',
          '04 16 24',
          '14 16',
          '14 16|06 26',
          '04 26|24 06',
          '06 26',
        ],
      },
    },
    plans: [[['part'], 1]],
    ink: [2, 9],
  },
};

export const SYLLABARIES = { legged, brushed, stacked };
