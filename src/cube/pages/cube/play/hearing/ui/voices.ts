import type { CanDispose, Ending } from '@/kernel/shared/typings';

import { MOST_HEARD } from '@/cube/shared/backend-protocol';
import type { Keeping } from '@/cube/shared/keeping';
import type { Pose } from '@/cube/entities/world';
import type { World } from '@/cube/features/link';
import { type Emitter, LAWS, levelAt, placedFrom } from '@/cube/features/sound';
import { type Saying, saying } from '@/cube/features/talk';

import { type Body, mouthReach, seedOf } from '../../../others';

/** The voices of the players near who talk, each from its body's mouth. */
type Voices = CanDispose & {
  /**
   * A frame of them, for an ear at `ear` with `bodies` about it: the world is
   * told whom the page has on of those near enough, and only their voices come.
   */
  hear: (bodies: readonly Body[], ear: Pose) => void;
};

/** What goes by a clock that counts seconds. */
type Ticking = { context: { currentTime: number } };

type Mouthpiece = Emitter & Ticking;

/** What of the page's `Ears` a voice comes through. */
export type VoiceEars = {
  speaker: () => Ticking | null;
  outlet: () => Mouthpiece | null;
};

/** The level a voice is asked for from, and the one under which it no longer is, both too faint to be missed: apart, for a listener between them not to ask at every step. */
const ASKED_FROM = 0.01;
const ASKED_TO = 0.005;

/** How much of the rooms' echo a voice has, of what any other sound would: with all of it, a hall of three seconds runs its words together. */
const ECHOED = 0.5;

/** Seconds a voice takes to die away once it is off or its body is gone. */
const DIES = 0.15;

/** Seconds after the last of a voice that what it came out of is done with. */
const RESTS = 3;

/** One of them, over once the last of it there is ends, by its outlet's clock. */
type Voice = Ending & { mouth: Saying; outlet: Mouthpiece };

/** The voices `world` tells of, through `ears`, of those whom `hears` has on by the names on their badges. */
export function voicesHeard(
  world: World,
  { speaker, outlet }: VoiceEars,
  hears: Keeping['hears'],
): Voices {
  const voices = new Map<string, Voice>();
  /** The bodies the page has on, by id. */
  let on = new Map<string, Body>();
  /** The ids the world knows of over this connection. */
  let told = '';
  let epoch = world.epoch();

  const end = (id: string, voice: Voice): void => {
    voice.outlet.letGo(DIES);
    voices.delete(id);
  };
  const begun = (id: string): Voice | null => {
    const from = outlet();
    if (from === null) return null;
    const { currentTime: endsAt } = from.context;
    const voice = { mouth: saying(seedOf(id)), outlet: from, endsAt };
    voices.set(id, voice);
    return voice;
  };
  const tell = (ids: string[]): void => {
    if (world.epoch() !== epoch) {
      epoch = world.epoch();
      told = '';
    }
    const next = ids.toSorted().join(' ');
    if (next !== told && world.hear(ids)) told = next;
  };

  const stop = world.onTalked(({ id, ...talked }) => {
    if (talked.talk === 'hush') {
      voices.get(id)?.mouth.end();
      return;
    }
    // Sound of somebody not on was on its way as they were turned off.
    if (talked.sound === undefined || !on.has(id)) return;
    const voice = voices.get(id) ?? begun(id);
    if (voice === null) return;
    const { mouth, outlet: from } = voice;
    const said = mouth.say(talked.sound, from.context.currentTime);
    if (said === null) return;
    from.sound(said, said.at);
    voice.endsAt = said.at + said.samples.length / said.rate;
  });

  return {
    hear: (bodies, ear) => {
      const now = speaker()?.context.currentTime ?? null;
      // A page that cannot sound yet hears nobody, and nobody is told it does.
      const near = now === null ? [] : bodies;
      const isAsked = (body: Body): boolean =>
        body.badge !== undefined &&
        hears(body.badge) &&
        levelAt(LAWS.voice, mouthReach(ear, body)) >=
          (on.has(body.id) ? ASKED_TO : ASKED_FROM);
      on = new Map(
        near
          .filter((body) => isAsked(body))
          .slice(0, MOST_HEARD)
          .map((body) => [body.id, body]),
      );
      tell([...on.keys()]);
      for (const [id, voice] of voices) {
        const body = on.get(id);
        if (body === undefined || (now ?? 0) > voice.endsAt + RESTS) {
          end(id, voice);
          continue;
        }
        const reach = mouthReach(ear, body);
        const placed = placedFrom(reach);
        voice.outlet.place({
          ...placed,
          reverb: ECHOED * placed.reverb,
          levels: { heard: levelAt(LAWS.voice, reach) },
        });
      }
    },
    dispose: () => {
      stop();
      for (const [id, voice] of voices) end(id, voice);
    },
  };
}
