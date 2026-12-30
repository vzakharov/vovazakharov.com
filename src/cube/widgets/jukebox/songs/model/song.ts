import type { Ranged, WithNumber } from '@/kernel/shared/typings';

import { type Rolls, rollsOf } from '@/arcade/shared/rolls';
import {
  type Busy,
  type InMode,
  type Metre,
  METRES,
  type Scale,
  stepsOf,
} from '@/arcade/entities/theme';

import {
  FAMILIES,
  type FamilyName,
  type InstrumentName,
  type Part,
  type Touch,
  TOUCHES,
  type Tuning,
} from '../../band';
import { type Groove, type GrooveName, GROOVES } from '../../grooves';
import { FORMS, type Stretch, type Telling } from '../config/forms';
import {
  type ChordColour,
  HARMONIES,
  type HarmonyName,
} from '../config/harmonies';

type Barred = { bars: number };

/** Which bar of its song something begins at. */
export type FromBar = { fromBar: number };

/** A stretch of a song, from the bar it begins at, and how many semitones up from where the song began it is. */
export type Section = Stretch & Barred & FromBar & { semitonesUp: number };

type Grooving = { groove: GrooveName };

export type Harmonised = { harmony: HarmonyName };

/** How a song's chords are played, and of how many notes. */
export type Coloured = { colour: ChordColour };
export type Chorded = Coloured & { touch: Touch };

/** How a song's time goes: seconds a step takes, a sixteenth of a common bar, and how far the second of two leans. */
export type Paced = { stepLasts: number; swungTo: number };

/**
 * A song by what it is like and when it is played, its notes not yet written:
 * plain data, to be sent to whoever writes them. Its seconds are its night's, and
 * its number is what the dice of its notes are thrown by.
 */
export type Song = Ranged &
  Grooving &
  Harmonised &
  Chorded &
  Paced &
  Barred &
  InMode &
  Busy &
  WithNumber & {
    tonic: Scale['tonic'];
    players: Record<Part, InstrumentName>;
    drums: Tuning;
    wornOut: number;
    sections: readonly Section[];
  };

/** Told of a night's songs, one after another. */
export type WithSongs = { songs: readonly Song[] };

export const metreOf = ({ groove }: Grooving): Metre =>
  METRES[GROOVES[groove].metre];

/** How hard a band is driven when nobody asks for more: enough for its loudest to give a little. */
const DRIVE = 1.5;

/** Seconds a song takes, about, before the next one is due. */
export const SONG_LASTS = 125;

const between = (rolls: Rolls, name: string, { from, to }: Ranged): number =>
  from + rolls.share(name) * (to - from);

/** `bars` bars of a song, in stretches: eight each, an opening and a close of four or eight, and four more before the last where they do not come out even. */
function sectionsOf(bars: number, rolls: Rolls): Section[] {
  const form: readonly Telling[] = rolls.among('form', FORMS);
  const isShort = bars < 24;
  const opens = isShort || rolls.happens('opens short', 0.5) ? 4 : 8;
  const closes = 4;
  const middle = bars - opens - closes;
  const eights = Math.floor(middle / 8);
  const left = middle - 8 * eights;
  const stretches: Array<Stretch & Barred> = [
    { tells: 'opens', bars: opens, crowd: 0.3 },
  ];
  for (let n = 0; n < eights; n += 1) {
    const isLast = n === eights - 1;
    if (isLast && left > 0) {
      stretches.push({ tells: 'breaks', bars: left, crowd: 0.35 });
    }
    const tells = isLast ? 'tells' : (form[n % form.length] ?? 'tells');
    const grown = eights === 1 ? 1 : 0.55 + (0.45 * n) / (eights - 1);
    stretches.push({
      tells,
      bars: 8,
      crowd: tells === 'breaks' ? 0.25 : grown,
    });
  }
  if (eights === 0 && left > 0) {
    stretches.push({ tells: 'tells', bars: left, crowd: 0.8 });
  }
  stretches.push({ tells: 'closes', bars: closes, crowd: 0.5 });
  const lift = rolls.happens('goes up', 0.3) ? rolls.whole('up', 1, 3) : 0;
  let fromBar = 0;
  return stretches.map((stretch, n) => {
    const isEnd = n >= stretches.length - 2;
    const section = { ...stretch, fromBar, semitonesUp: isEnd ? lift : 0 };
    fromBar += stretch.bars;
    return section;
  });
}

const namesOf = <Name extends string>(all: Record<Name, unknown>): Name[] =>
  Object.keys(all).filter((name): name is Name => name in all);

/** Somebody of `families` for `part`, who is none of `taken`. */
function playerOf(
  part: keyof (typeof FAMILIES)[FamilyName],
  families: readonly FamilyName[],
  taken: readonly InstrumentName[],
  rolls: Rolls,
): InstrumentName {
  const all: InstrumentName[] = families.flatMap((name) => [
    ...FAMILIES[name][part],
  ]);
  const free = all.filter((name) => !taken.includes(name));
  return rolls.among(part, free.length === 0 ? all : free);
}

/** Who plays a song over a groove of `whose`, or over anybody's. */
function playersOf(
  whose: FamilyName | undefined,
  rolls: Rolls,
): Song['players'] {
  const shuffled = rolls.shuffled('families', namesOf(FAMILIES));
  // A band is a family with a stranger or two in it.
  const home = whose ?? shuffled[0];
  const stranger = shuffled.find((name) => name !== home);
  if (home === undefined || stranger === undefined) {
    throw new Error('Nobody to play');
  }
  const from = (part: string, chance: number): FamilyName[] =>
    rolls.happens(`strange ${part}`, chance) ? [stranger] : [home];
  const isOwn = whose !== undefined;
  const bass = playerOf('bass', from('bass', isOwn ? 0 : 0.3), [], rolls);
  const comp = playerOf('comp', from('comp', isOwn ? 0 : 0.45), [bass], rolls);
  const singer = from('lead', isOwn ? 0.25 : 0.45);
  const lead = playerOf('lead', singer, [bass, comp], rolls);
  const others = rolls.under('others');
  const taken = [bass, comp, lead];
  return {
    bass,
    comp,
    lead,
    second: playerOf('lead', [home, stranger], taken, others),
    answer: playerOf('comp', [home, stranger], taken, others),
    pad: playerOf('pad', from('pad', 0.4), [], rolls),
  };
}

/** What `night` is not to hear twice. */
type Heard = { grooves: GrooveName[]; harmonies: HarmonyName[] };

/** One of `all` that is not among `heard`, unless every one is. */
const fresh = <Name extends string>(
  name: string,
  all: Record<Name, unknown>,
  heard: readonly Name[],
  rolls: Rolls,
): Name => {
  const names = namesOf(all);
  const left = names.filter((each) => !heard.includes(each));
  return rolls.among(name, left.length === 0 ? names : left);
};

/** A song by dice that fills `slot` to the bar, like none of what is `heard`. */
function songIn({ from, to }: Ranged, number: string, heard: Heard): Song {
  const rolls = rollsOf(number).under('song');
  const groove = fresh('groove', GROOVES, heard.grooves, rolls);
  const harmony = fresh('harmony', HARMONIES, heard.harmonies, rolls);
  const { metre, beat, swing, busy, home, wornOut }: Groove = GROOVES[groove];
  const { colours, modes } = HARMONIES[harmony];
  const steps = stepsOf(METRES[metre]);
  const [first = 4] = METRES[metre].beats;
  const wanted = (between(rolls, 'beat', beat) / first) * steps;
  const bars = 4 * Math.max(3, Math.round((to - from) / wanted / 4));
  return {
    number,
    from,
    to,
    groove,
    harmony,
    bars,
    colour: rolls.among('colour', colours),
    mode: rolls.among('mode', modes),
    tonic: 60 + rolls.whole('tonic', -5, 6),
    players: playersOf(home, rolls.under('players')),
    touch: rolls.among('touch', TOUCHES),
    drums: {
      higher: 0.86 + 0.32 * rolls.share('drums higher'),
      longer: 0.75 + 0.6 * rolls.share('drums longer'),
    },
    swungTo: between(rolls, 'swing', swing),
    busyness: between(rolls, 'busy', busy),
    wornOut: wornOut ?? DRIVE,
    stepLasts: (to - from) / (bars * steps),
    sections: sectionsOf(bars, rolls.under('sections')),
  };
}

/**
 * The songs of a night, end to end through its `slots`, each a different one: a
 * slot is filled by as many as last about as long as a song does. `number` is
 * the night's own, in digits.
 */
export function songsOf(slots: readonly Ranged[], number: string): Song[] {
  const heard: Heard = { grooves: [], harmonies: [] };
  const songs: Song[] = [];
  for (const { from, to } of slots) {
    const count = Math.max(1, Math.round((to - from) / SONG_LASTS));
    for (let n = 0; n < count; n += 1) {
      const nth = String(songs.length).padStart(3, '0');
      const own = {
        from: from + ((to - from) * n) / count,
        to: from + ((to - from) * (n + 1)) / count,
      };
      // Through a number, which drops the zeros a night 0 would begin it with.
      const song = songIn(own, String(BigInt(`${number}${nth}`)), heard);
      heard.grooves.push(song.groove);
      heard.harmonies.push(song.harmony);
      songs.push(song);
    }
  }
  return songs;
}
