import type { InstrumentName } from '../lib/sampled';

/** What there is to play in a band, drums aside. */
export type Part = 'bass' | 'comp' | 'lead' | 'second' | 'answer' | 'pad';

/** How chords are played: at once, one string after another, or a note at a time. */
export const TOUCHES = ['at once', 'strummed', 'broken'] as const;
export type Touch = (typeof TOUCHES)[number];

/** A family of instruments that go together, one to be taken for each part. */
type Family = Record<
  'bass' | 'comp' | 'lead' | 'pad',
  readonly InstrumentName[]
>;

/** Who tends to play together. A band takes each of its parts from one of two of these. */
export const FAMILIES = {
  club: {
    bass: ['upright bass'],
    comp: ['piano', 'electric piano', 'vibraphone', 'muted guitar'],
    lead: ['saxophone', 'muted trumpet', 'clarinet', 'vibraphone', 'trombone'],
    pad: ['soft brass', 'organ'],
  },
  street: {
    bass: ['tuba', 'upright bass'],
    comp: ['accordion', 'banjo', 'tack piano', 'mandolin'],
    lead: ['clarinet', 'trumpet', 'violin', 'accordion', 'harmonica'],
    pad: ['harmonium', 'soft brass'],
  },
  beach: {
    bass: ['electric bass', 'bass marimba'],
    comp: ['nylon guitar', 'steel pan', 'marimba', 'electric piano'],
    lead: ['steel pan', 'flute', 'whistling', 'trumpet', 'kalimba'],
    pad: ['choir', 'organ'],
  },
  studio: {
    bass: ['electric bass', 'muted bass'],
    comp: ['reed piano', 'electric piano', 'muted guitar', 'steel guitar'],
    lead: ['saxophone', 'trumpet', 'electric piano', 'flute', 'trombone'],
    pad: ['strings', 'organ', 'soft brass'],
  },
  parlour: {
    bass: ['cello', 'upright bass'],
    comp: ['harpsichord', 'harp', 'pizzicato', 'felt piano', 'celesta'],
    lead: ['violin', 'cello', 'flute', 'bassoon', 'musical saw'],
    pad: ['strings', 'harmonium'],
  },
  nursery: {
    bass: ['bass marimba', 'bassoon', 'muted bass'],
    comp: ['toy piano', 'kalimba', 'pizzicato', 'celesta', 'marimba'],
    lead: ['ocarina', 'whistling', 'toy piano', 'musical saw', 'clarinet'],
    pad: ['choir', 'harmonium'],
  },
  mountain: {
    bass: ['upright bass', 'cello'],
    comp: ['steel guitar', 'banjo', 'mandolin', 'twelve strings', 'zither'],
    lead: ['violin', 'harmonica', 'mandolin', 'whistling', 'zither'],
    pad: ['harmonium', 'strings'],
  },
  garage: {
    bass: ['picked bass'],
    comp: ['power chords'],
    lead: ['lead guitar'],
    pad: ['choir', 'organ', 'strings'],
  },
  corner: {
    bass: ['long kick'],
    comp: ['celesta', 'felt piano', 'pizzicato', 'harp'],
    lead: ['flute', 'celesta', 'harpsichord', 'whistling'],
    pad: ['choir', 'strings'],
  },
  drift: {
    bass: ['long kick'],
    comp: ['felt piano', 'reed piano', 'muted guitar'],
    lead: ['tuned cowbell'],
    pad: ['choir', 'organ'],
  },
} as const satisfies Record<string, Family>;
export type FamilyName = keyof typeof FAMILIES;
