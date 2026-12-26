/** Halves of a name that means nothing and sounds like a factory. */
export const FIRST_HALVES = [
  'AKA',
  'FUJO',
  'HANA',
  'HOKU',
  'INO',
  'KIRI',
  'KUMO',
  'MARU',
  'MORI',
  'MOTO',
  'NAGA',
  'NISHI',
  'RYU',
  'SHIRO',
  'TAKA',
  'TOMO',
  'YAMA',
] as const;

export const SECOND_HALVES = [
  'DORI',
  'GAWA',
  'KEI',
  'MARO',
  'MATIC',
  'MURA',
  'RON',
  'SAKI',
  'TEK',
  'TOMO',
  'TRONIC',
] as const;

export const MAKERS_PLACES = [
  'CHERRY PIT',
  'CROOKED MILE',
  'DRY LAKE',
  'EVENING TRAIN',
  'FOUR COUSINS',
  'GOLDEN GOAT',
  'LITTLE THUNDER',
  'LOST PIER',
  'LUCKY SIX',
  'OLD UMBRELLA',
  'SECOND BEST',
  'SECOND NATIONAL',
  'THURSDAY',
  'TIN SPOON',
  'UPPER VALLEY',
  'WET HARBOUR',
] as const;

export const MAKERS_TRADES = [
  'AMUSEMENTS',
  'COIN CO.',
  'ELECTRIC GAMES',
  'GAMES',
  'JUKEBOX CO.',
  'LEISURE',
  'NOVELTY CO.',
  'PINBALL',
  'VENDING',
] as const;

/** The years there were such machines, by how many of them there were. */
export const YEARS: ReadonlyArray<readonly [number, number]> = [
  [1978, 1],
  [1979, 2],
  [1980, 4],
  [1981, 6],
  [1982, 7],
  [1983, 6],
  [1984, 5],
  [1985, 4],
  [1986, 3],
  [1987, 2],
];
