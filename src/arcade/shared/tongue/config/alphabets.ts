import type { Hand } from './hand';

/** Cut with a knife across the grain: staves and slants, and nothing level. */
const carved: Hand = {
  writes: 'sounds',
  room: { consonants: 17, vowels: 6, clusters: true },
  runs: 'right',
  turns: ['as is', 'aside', 'over'],
  letters: {
    places: {
      staff: { knows: 1, of: ['20 26'] },
      side: { knows: 1, of: ['10 16'] },
      pair: { knows: 1, of: ['00 06|40 46'] },
      arms: {
        knows: 5,
        of: ['02 20 42', '00 22 40', '22 40', '20 42', '00 22', '02 20'],
      },
      roots: {
        knows: 5,
        of: ['06 24 46', '04 26 44', '24 46', '26 44', '06 24', '04 26'],
      },
      twig: {
        knows: 3,
        of: ['10 32', '12 30', '10 43', '13 40', '10 32 14'],
      },
      bough: {
        knows: 3,
        of: ['14 36', '16 34', '13 46', '16 43', '12 34 16'],
      },
      web: {
        knows: 5,
        of: [
          '00 44',
          '02 46',
          '04 40',
          '02 24 42',
          '04 22 44',
          '02 20 42',
          '04 26 44',
        ],
      },
      lone: {
        knows: 5,
        of: [
          '20 42 24 02 20',
          '30 12 34 16',
          '00 46|40 22',
          '20 42 06',
          '20 02 24 42 20|24 26',
          '06 42 20 02 46',
          '20 02 46',
          '20 42 06|02 24',
          '00 22 40|04 26 44',
        ],
      },
    },
    plans: [
      [['staff', 'arms'], 3],
      [['staff', 'roots'], 3],
      [['staff', 'arms', 'roots'], 6],
      [['side', 'twig'], 2],
      [['side', 'bough'], 2],
      [['side', 'twig', 'bough'], 4],
      [['pair', 'web'], 4],
      [['lone'], 4],
    ],
    ink: [7, 17],
  },
};

/** Hung from a line that runs along the heads of a word. */
const hung: Hand = {
  writes: 'sounds',
  room: { consonants: 17, vowels: 6, clusters: true },
  runs: 'right',
  turns: ['as is', 'as is', 'aside'],
  letters: {
    places: {
      head: { knows: 1, of: ['00 40'] },
      stem: { knows: 1, of: ['40 46'] },
      body: {
        knows: 17,
        of: [
          '10 13 43',
          '43 13 04 15',
          '10 14 05',
          '10 15 45|05 05',
          '42 12 03 04 15 45',
          '10 12 23 05|23 43',
          '05 03 12 23 25|23 43',
          '03 43|14 25 45',
          '00 03 14 23 20',
          '10 11 22 13 24 44',
          '20 05',
          '01 34 44',
          '40 03 46',
          '20 02 24 06',
          '43 23 12 03 14 23',
          '44 24 13 04 15 24',
          '02 12 24 15 04',
          '42 22 13 24 05',
          '43 13 04 05 16 26',
          '02 22 25|02 05',
          '01 03 14 34 43',
          '45 25 14 23 32',
          '03 14 25|45 25',
        ],
      },
      drop: {
        knows: 12,
        of: [
          '20 21 11 02 04 15 35 44',
          '20 22 12 03 04 15 35 44 43 32 22',
          '20 21 11 02 13 33 44 45 36 16 05',
          '20 21 11 02 04 15 35 44 33 24',
          '20 22 13 35 46',
          '20 21 11 02 13 33 24 15 36 46',
          '20 22 12 03 14 34 45 46',
          '20 21 31 42 33 23|33 44 35 15 04',
          '20 02 24 42 20|24 26',
          '30 03 36|14 44',
          '10 13 24 33 30|24 26',
          '20 22 02 05 16 36 45 42',
          '20 23 03 05 16|23 43 45 36',
          '20 24 04 06|24 44 46',
        ],
      },
    },
    plans: [
      [['head', 'stem'], 1],
      [['head', 'stem', 'body'], 12],
      [['head', 'drop'], 9],
    ],
    ink: [9, 21],
  },
};

/** Bowls and loops, as a stylus writes on a leaf that would split along a straight line. */
const rounded: Hand = {
  writes: 'sounds',
  room: { consonants: 17, vowels: 6, clusters: true },
  runs: 'right',
  turns: ['as is', 'aside', 'over'],
  letters: {
    places: {
      bowl: {
        knows: 8,
        of: [
          '12 32 43 45 36 16 05 03 12',
          '12 03 05 16 36 45 43 32',
          '16 05 03 12 32 43 45 36',
          '03 12 32 43 45 36 16 05',
          '16 05 03 12 23 25|23 32 43 45 36',
          '12 03 05 16 25 23|25 36 45 43 32',
          '33 13 04 16 36 45 43 32 12',
          '43 32 12 03 05 16 36 34 24',
          '05 03 12 32 43 45 36 25 24',
          '16 05 04 13 33 44 35 25',
        ],
      },
      arm: {
        knows: 7,
        of: [
          '43 41 30 20',
          '03 01 10 20',
          '43 41 30 10 01',
          '03 01 10 30 41',
          '12 10',
          '32 30',
          '22 20 40',
          '22 20 00',
          '12 01 10 21',
          '32 21 30 41',
          '20 20',
        ],
      },
      heart: { knows: 1, of: ['24 24', '14 34'] },
    },
    plans: [
      [['bowl'], 4],
      [['bowl', 'arm'], 12],
      [['bowl', 'heart'], 2],
    ],
    ink: [9, 20],
  },
};

/** Square turns and nothing slanted, as cut in a seal. */
const squared: Hand = {
  writes: 'sounds',
  room: { consonants: 17, vowels: 6, clusters: true },
  runs: 'right',
  turns: ['as is', 'aside', 'over'],
  letters: {
    places: {
      frame: {
        knows: 8,
        of: [
          '00 40 46',
          '06 00 40 46',
          '00 40 46 06',
          '00 06 46 40',
          '06 46 40 00 03',
          '02 00 40 46 06 04',
          '03 00 40 46 06',
          '20 00 06 46 40',
          '00 40|20 26|06 46',
          '40 20 26 06',
          '03 00 40 43 03|43 46',
          '00 06 46 43 03',
        ],
      },
      inner: {
        knows: 8,
        of: [
          '20 24',
          '22 26',
          '02 22 24',
          '22 24 44',
          '03 23',
          '23 43',
          '02 06',
          '03 06 26',
          '22 42',
          '04 24 26',
          '02 22 26',
          '24 24',
          '03 43',
          '20 22 02',
        ],
      },
    },
    plans: [
      [['frame'], 2],
      [['frame', 'inner'], 10],
    ],
    ink: [9, 21],
  },
};

/** One running line, a word long, with teeth and bowls on it and dots about it. */
const running: Hand = {
  writes: 'sounds',
  room: { consonants: 17, vowels: 6, clusters: true },
  runs: 'left',
  turns: ['as is'],
  tail: '04 05 16 36 45',
  letters: {
    places: {
      line: { knows: 1, of: ['04 44'] },
      body: {
        knows: 11,
        of: [
          '24 22',
          '24 20',
          '14 12|34 32',
          '04 02|24 22|44 42',
          '14 13 22 32 43 44',
          '14 13 22 33 34',
          '14 10|34 30',
          '24 40',
          '12 32 14',
          '30 12 34',
          '34 33 22 13 24|34 25 06',
          '22 33 34',
          '24 26 06',
          '14 15 26 35 34',
          '42 22 13 24',
          '24 22 40',
        ],
      },
      above: {
        knows: 2,
        of: ['', '20 20', '10 10|30 30', '00 00|20 20|40 40'],
      },
      below: { knows: 2, of: ['', '26 26', '16 16|36 36'] },
    },
    plans: [
      [['line', 'body'], 8],
      [['line', 'body', 'above'], 6],
      [['line', 'body', 'below'], 6],
    ],
    ink: [6, 16],
  },
};

/** Signs that stand alone, most of them the same from either side. */
const signs: Hand = {
  writes: 'sounds',
  room: { consonants: 17, vowels: 6, clusters: true },
  runs: 'right',
  turns: ['as is', 'over'],
  letters: {
    places: {
      axis: { knows: 1, of: ['20 26'] },
      ring: {
        knows: 3,
        of: [
          '10 30 41 45 36 16 05 01 10',
          '11 31 42 44 35 15 04 02 11',
          '20 42 24 02 20',
          '22 44 26 04 22',
          '00 40 46 06 00',
        ],
      },
      cross: {
        knows: 4,
        of: ['00 40', '03 43', '06 46', '01 41', '05 45', '13 33'],
      },
      wing: {
        knows: 6,
        of: [
          '00 22 40',
          '06 24 46',
          '00 02 13 33 42 40',
          '06 04 13 33 44 46',
          '01 03 14 34 43 41',
          '02 20 42',
          '04 26 44',
          '00 06|40 46',
          '01 05|41 45',
        ],
      },
      dots: { knows: 3, of: ['23 23', '03 03|43 43', '21 21|25 25'] },
    },
    plans: [
      [['axis', 'ring'], 2],
      [['axis', 'wing'], 5],
      [['axis', 'cross', 'wing'], 4],
      [['ring', 'dots'], 2],
      [['ring', 'cross'], 2],
      [['wing', 'cross'], 4],
      [['wing', 'dots'], 3],
      [['ring'], 1],
    ],
    ink: [7, 21],
  },
};

export const ALPHABETS = { carved, hung, rounded, squared, running, signs };
