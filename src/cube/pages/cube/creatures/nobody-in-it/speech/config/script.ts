import type { Worn } from '../../heads';

/** What it says first as each thing it has put itself on. */
export const OPENS_AS: Record<Worn, string> = {
  'water-cooler': 'I am mostly water.',
  'filing-cabinet': 'I have it all in here.',
  'server-rack': 'I think. I think I think.',
  'notice-board': 'Notice me.',
  'vending-machine': 'Pay me first.',
  'arcade-cabinet': 'One more. One more game.',
  'cubicle-screen': 'I am working.',
  'cardboard-box': 'I am full of something.',
  mannequin: 'Finally. A head.',
  copier: 'I am an original.',
  whiteboard: 'As I was saying.',
  tv: 'Good evening. Here is the news.',
  bookshelf: 'I have read all of it.',
  locker: 'I keep it all inside.',
  wardrobe: 'I have nothing to wear.',
  payphone: 'Hello? It is for me.',
  tank: 'There is something on my mind.',
  monolith: 'I have always been here.',
  mirror: 'You look like me.',
  window: 'You can see right through me.',
  curtain: 'There is nobody behind me.',
  crate: 'This side up.',
  stall: 'Occupied.',
  wall: 'If these walls could talk.',
};

/** What it has more than one thing to say on, or would if it were asked more. */
export const OCCASIONS = [
  'asks',
  'granted',
  'holds',
  'slips',
  'invites',
  'offers',
  'gives_up',
  'mutters',
  'greets',
  'asks_after',
  'sees',
  'promises',
  'reports',
  'adds_up',
] as const;
export type Occasion = (typeof OCCASIONS)[number];

/** Everything else it says, by when: on each such occasion the next line of those, from one of them on that is another every night. */
export const SAID_ON: Record<Occasion, readonly string[]> = {
  /** To a thing it has looked up and down, and once that has not answered. */
  asks: [
    'Is this head taken?',
    'Excuse me. Is this one taken?',
    'Anybody in there?',
    'May I?',
  ],
  granted: ['Good.', 'Thank you.', 'Nobody. Good.'],
  /** As somebody. */
  holds: [
    'I used to be a drawing.',
    'It is all in the glasses.',
    'Ask me anything. No. Not that.',
    'I never forget a face. I have one.',
    'Do not look behind me.',
    'I am somebody now.',
    'You can always tell by the beard.',
    'People say I look like someone.',
    'Who are you?',
    'Somebody drew me. They forgot one thing.',
    'I have a face. That is most of it.',
    'I think it is working.',
  ],
  /** As it comes off. */
  slips: [
    'No. It does not fit.',
    'No. That was not me.',
    'Not this one.',
    'I was somebody. For a moment.',
  ],
  /** To whoever there is, with its back to them. */
  invites: ['There is nobody in it.', 'Come in.', 'One size. Fits all.'],
  offers: [
    'I have the face. You have the head.',
    'You have a head. I can see it from here.',
    'Try me. I do not bite. I have no teeth.',
  ],
  gives_up: ['Another time.', 'Keep yours.', 'You will be back.'],
  /** On its way. */
  mutters: [
    'Where did I put my head?',
    'Not that one.',
    'Head. Head. Head.',
    'It was here yesterday.',
    'One of these must fit.',
    'Nobody. Nobody. Nobody.',
  ],
  /** To the one in the mirror, before it goes out and once it is back. */
  greets: ['Good evening.', 'You again.'],
  asks_after: ['Is that head taken?'],
  sees: ['Ah. You have no head either.'],
  promises: ['I will tell you when I find one.'],
  reports: ['Nothing. You?'],
  /** Once its hairs are counted: none of them is ever lost, and that is not what was missing. */
  adds_up: ['All here. But no head.', 'Eleven hairs. No head.'],
};

/** Its hairs as it counts them, and what it makes of the last but one. */
export const COUNTED = [
  'One.',
  'Two.',
  'Three.',
  'Four.',
  'Five.',
  'Six.',
  'Seven.',
  'Eight.',
  'Nine.',
  'Ten.',
] as const;
export const ONE_SHORT = 'Ten?';
export const LAST_COUNTED = 'Eleven.';

/** Climbing out of its sheet, once there is a mouth; and before it climbs back. */
export const CLIMBING = {
  wakes: 'Ah.',
  wonders: 'Has anyone seen a head?',
  calls: 'Come on.',
  leaves: 'Good night. Mind the hairs.',
} as const;
