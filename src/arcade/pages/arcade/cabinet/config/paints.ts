/** Four paints that go together, the brightest first, and the ground they are laid on. */
export type Paints = readonly [string, string, string, string, string];

/** What the sides of a cabinet are printed in. */
export const PAINTINGS: readonly Paints[] = [
  ['#ffc21a', '#fb7a00', '#e4243b', '#8a1f7a', '#1c0d38'],
  ['#fff36b', '#00d8ff', '#0089c4', '#034d86', '#071b3a'],
  ['#f7e2b0', '#f29c11', '#d2540f', '#8a2c10', '#2d140b'],
  ['#f9f871', '#ff5d8f', '#8a4bff', '#28c7e8', '#22085e'],
  ['#fff05a', '#a9ea00', '#22b455', '#007a66', '#04251f'],
  ['#ffe9d2', '#ff4a3a', '#c10023', '#6d0a1f', '#1a0a10'],
  ['#ffd23f', '#ff4d9d', '#7a55ff', '#3a26b8', '#140a42'],
  ['#ffffff', '#ff3d3d', '#a9bcc8', '#5b7080', '#18222b'],
  ['#ffb3f0', '#00f0c8', '#ff3fa4', '#5a2ae0', '#0b0f3f'],
  ['#ffe04a', '#ffffff', '#1f6bff', '#0b3ab8', '#0a1238'],
];

/** The strip along a cabinet's edges. */
export const EDGINGS = ['#e9ecef', '#ffcf33', '#e8263a', '#15151a'] as const;

/** Balls of sticks, and caps of buttons. */
export const PLASTICS = [
  '#e5261f',
  '#f5c211',
  '#1f7bf0',
  '#1fae52',
  '#f2f0ea',
  '#ff7a1a',
  '#e53d9b',
] as const;

/** The board a cabinet is made of, where it shows. */
export const CLADDING = {
  black: '#17151c',
  navy: '#121a33',
  oxblood: '#2b0f16',
  bottle: '#0f2622',
  wood: '#3b2214',
} as const;
export type Board = keyof typeof CLADDING;
