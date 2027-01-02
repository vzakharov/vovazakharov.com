import type { Named } from '@/kernel/shared/typings';

import type { Awaited } from '../../night';

/** What she takes a thing for, and what it is to do for her, any of which is its one job. */
type Called = Named & { jobs: readonly string[] };

/** Everything she stands before, as she calls it. */
export type Addressed = Exclude<Awaited, 'somebody' | 'dawn'>;

export const CALLED_BY_HER: Record<Addressed, Called> = {
  // Offices.
  desk: { name: 'desk', jobs: ['find my file', 'hold my phone'] },
  'office-chair': { name: 'chair', jobs: ['sit still'] },
  'filing-cabinet': { name: 'cabinet', jobs: ['open up'] },
  'water-cooler': { name: 'water cooler', jobs: ['pour me some water'] },
  copier: { name: 'copier', jobs: ['copy one page', 'copy me'] },
  whiteboard: { name: 'whiteboard', jobs: ['say something new'] },
  'cubicle-screen': { name: 'baby wall', jobs: ['be a real wall'] },
  bin: { name: 'bin', jobs: ['take yourself out'] },
  'server-rack': { name: 'computer', jobs: ['load'] },
  // Any building.
  'potted-plant': { name: 'plant', jobs: ['grow'] },
  'wall-clock': { name: 'clock', jobs: ['go faster'] },
  'notice-board': { name: 'board', jobs: ['notice me'] },
  'exit-sign': { name: 'sign', jobs: ['show me out'] },
  vent: {
    name: 'vent',
    jobs: ['breathe', 'say something', 'give me some air'],
  },
  radiator: { name: 'radiator', jobs: ['be hot'] },
  socket: { name: 'socket', jobs: ['charge my phone'] },
  'fire-extinguisher': { name: 'fire thing', jobs: ['be useful'] },
  'cardboard-box': { name: 'box', jobs: ['open up'] },
  bench: { name: 'bench', jobs: ['be a couch'] },
  locker: { name: 'locker', jobs: ['open up', 'keep my shoes'] },
  'vending-machine': {
    name: 'snack machine',
    jobs: ['give me my snack', 'take my money'],
  },
  payphone: { name: 'phone', jobs: ['call me back'] },
  'wet-floor-sign': { name: 'sign', jobs: ['dry up'] },
  'traffic-cone': { name: 'cone', jobs: ['move'] },
  ladder: { name: 'ladder', jobs: ['go somewhere'] },
  pipe: { name: 'pipe', jobs: ['stop dripping'] },
  mirror: { name: 'mirror', jobs: ['say something nice'] },
  // Homes.
  sofa: { name: 'couch', jobs: ['make room', 'be my bed'] },
  armchair: { name: 'armchair', jobs: ['make room'] },
  'floor-lamp': { name: 'lamp', jobs: ['light up'] },
  tv: { name: 'tv', jobs: ['play my show'] },
  bed: { name: 'bed', jobs: ['make yourself'] },
  mattress: { name: 'mattress', jobs: ['find a bed'] },
  wardrobe: { name: 'wardrobe', jobs: ['find me something to wear'] },
  bookshelf: { name: 'bookshelf', jobs: ['keep it short'] },
  // Places to wait, play or shop in.
  'shopping-cart': { name: 'cart', jobs: ['go straight'] },
  'arcade-cabinet': {
    name: 'game',
    jobs: ['let me win', 'give me one more game', 'play my song', 'be fun'],
  },
  'chair-stack': { name: 'pile of chairs', jobs: ['be one chair'] },
  slide: { name: 'slide', jobs: ['go up'] },
  'pool-ladder': { name: 'ladder', jobs: ['find a pool'] },
  // Works and laboratories.
  'lab-bench': { name: 'table', jobs: ['do some science', 'hold my phone'] },
  tank: { name: 'tank', jobs: ['get a fish'] },
  barrel: { name: 'barrel', jobs: ['roll over'] },
  crate: { name: 'crate', jobs: ['open up'] },
  'cable-reel': { name: 'giant spool', jobs: ['roll with it'] },
  monolith: { name: 'rock', jobs: ['explain yourself', 'say something'] },
  staircase: {
    name: 'staircase',
    jobs: ['be an elevator', 'go up by yourself'],
  },
  'cocktail-cabinet': { name: 'game', jobs: ['let me win', 'be fun'] },
  // Restrooms.
  stalls: {
    name: 'stall',
    jobs: ['open up', 'let me in', 'hurry up', 'be free'],
  },
  sinks: { name: 'sink', jobs: ['wash my hands', 'give me hot water'] },
  urinals: { name: 'weird sink', jobs: ['explain yourself'] },
  mop: { name: 'mop', jobs: ['clean something'] },
  pipes: { name: 'pipe', jobs: ['stop dripping'] },
  clock: { name: 'clock', jobs: ['go faster'] },
  dryer: { name: 'hand dryer', jobs: ['dry my hands'] },
  towels: { name: 'towel thing', jobs: ['give me one towel'] },
  'changing-table': { name: 'baby table', jobs: ['change'] },
  // No thing at all.
  wall: {
    name: 'wall',
    jobs: [
      'be a door',
      'move over',
      'have a window',
      'let me in',
      'fall down',
      'get out of my way',
      'say something',
      'open up',
    ],
  },
  door: { name: 'door', jobs: ['open', 'open up', 'let me out'] },
};

/** Whether that is a thing to talk to. */
export const isAddressed = (awaits: string): awaits is Addressed =>
  awaits in CALLED_BY_HER;
