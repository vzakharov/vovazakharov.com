/** Halves of a name that means nothing and sounds like a factory. */
export const FIRST_HALVES = [
  'AKA',
  'DAI',
  'FUJO',
  'GEN',
  'HANA',
  'HOKU',
  'KIRI',
  'KUMO',
  'MARU',
  'MORI',
  'NAGA',
  'NISHI',
  'OKI',
  'RYU',
  'SHIRO',
  'TAKA',
  'TOMO',
  'YAMA',
] as const;

export const SECOND_HALVES = [
  'DEN',
  'DORI',
  'GAWA',
  'KEI',
  'MATIC',
  'MURA',
  'RON',
  'SAKI',
  'TEK',
  'TOMO',
  'TRONIC',
  'WA',
] as const;

export const PLACES = [
  'ATLANTIC',
  'BIG LAKE',
  'CHERRY HILL',
  'EASTERN',
  'EVENING STAR',
  'GOLDEN GOAT',
  'GREAT PLAINS',
  'HARBOUR',
  'LUCKY SEVEN',
  'NORTHERN',
  'OAK STREET',
  'SECOND NATIONAL',
  'SILVER SPOON',
  'SOUTH PIER',
  'THREE BROTHERS',
  'UPPER VALLEY',
] as const;

export const TRADES_OF_MAKERS = [
  'AMUSEMENTS',
  'COIN CO.',
  'ELECTRIC',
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
