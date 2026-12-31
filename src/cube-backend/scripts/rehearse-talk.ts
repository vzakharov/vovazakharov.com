/**
 * Has one player talk to another in the browser, against the cube's Worker on
 * this machine. The first holds the key with the cube's own announcement for a
 * microphone. The other, before them, sees it written in the bubble beside
 * their head and hears it, mutes them and undoes it, and sees what is left once
 * the key is let go; then comes back behind them, and mutes everybody and
 * has them back. How long the voice takes from mouth to ear is printed.
 *
 *   pnpm rehearse:talk                 # frames to tmp/cube/talk/
 *   pnpm rehearse:talk --out <dir>     # frames there instead
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import type { Talked } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import type { Pose, Vec3 } from '@/cube/entities/world';
import { lineFor, utter, voiceOf, wavOf } from '@/cube/features/voice';

import { framesIn, FROM, once } from './lib/rehearsal-cues';
import { delayBetween, stretchesOn, timed } from './lib/rehearsal-delay';
import type { PlayerPage } from './lib/rehearsal-page';
import { eyeOn, openestOn } from './lib/rehearsal-places';
import { rehearsed } from './lib/rehearsal-rig';

import { flag } from '@/kernel/scripts/lib/argv';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = framesIn('talk');
const TALK_FLOOR = Number(flag('floor') ?? '10');
const RATE = 48_000;
/**
 * How finely the pages are drawn while anybody talks, and for a frame: speech
 * goes as fast as it is said, whatever a page takes to draw.
 */
const TALKING = 0.1;
const SHOT = 0.6;
/** How long the key is held to mute everybody, by the machine's own clock, in milliseconds. */
const HELD_MS = 900;
/** How long after the key is let go a frame shows the bubble gone and the signs still in the air, in milliseconds. */
const POPPED_MS = 420;
/** How many stretches of talk the delay is told from, some four seconds of them. */
const STRETCHES = 50;

/**
 * Where the two stand in their room, and whoever looks from behind: a little
 * aside.
 */
const TALKS = { u: 0.36, v: 0.5 };
const LOOKS = { u: 0.62, v: 0.5 };
const BEHIND = { u: 0.05, v: 0.42 };

/** The head of whoever stands at `u`, `v`. */
const headAt = ({ u, v }: typeof TALKS): Vec3 => [u, EYE_HEIGHT, v];

/** All `page` has heard of talk. */
const talkTo = async (page: PlayerPage): Promise<Talked[]> =>
  (await page.heard()).filter((said) => 'talk' in said);

/** The signs `page` has been told of since the last key it was told is let go. */
const signsTo = async (page: PlayerPage) => {
  const told = await talkTo(page);
  const press = told.slice(
    told.findLastIndex(({ talk }) => talk === 'hush') + 1,
  );
  return press.flatMap((said) => (said.talk === 'signs' ? said.signs : []));
};

/** Whether anybody hears the player of `page`, as it was last told. */
const isHeard = async (page: PlayerPage): Promise<boolean> =>
  (await page.heard()).findLast((said) => 'isHeard' in said)?.isHeard ?? false;

/** Whether `page` has been sent anything to sound a talker by. */
const isSent = async (page: PlayerPage): Promise<boolean> =>
  (await talkTo(page)).some(
    (said) => said.talk === 'signs' && said.sound !== undefined,
  );

/** Has `page` sound at all, which none does before the first key, whichever that is. */
const sounds = async (page: PlayerPage): Promise<void> => page.press('KeyZ');

/** Resolves once `page` has word of another player standing in its rooms. */
const met = async (page: PlayerPage): Promise<void> =>
  once(async () => {
    const bodies = (await page.heard()).filter((said) => 'pose' in said);
    return (bodies.at(-1)?.pose ?? null) !== null;
  }, 'The two never met');

/** Has `page` opened with its player at `pose`, where it is shot from. */
const stands = async (page: PlayerPage, pose: Pose): Promise<void> => {
  await page.drawAt(SHOT);
  await page.standAt(pose);
  await page.drawAt(TALKING);
};

const kept = fs.mkdtempSync(path.join(os.tmpdir(), 'cube-talk-'));
const microphone = path.join(kept, 'said.wav');
fs.writeFileSync(
  microphone,
  wavOf(
    utter(
      lineFor('announcement', TALK_FLOOR, 0),
      voiceOf('building', TALK_FLOOR),
      RATE,
    ),
    RATE,
  ),
);

await rehearsed(
  async ({ hurry, player, worldNow }) => {
    await hurry(FROM, 1);
    const room = openestOn(TALK_FLOOR, 12);
    const [talks, looks] = [await player(), await player()];
    await inTurn([talks, looks], async ({ send }) => {
      await send('Emulation.setFocusEmulationEnabled', { enabled: true });
    });
    const before = eyeOn(room, LOOKS.u, LOOKS.v, headAt(TALKS));
    await stands(talks, eyeOn(room, TALKS.u, TALKS.v, headAt(LOOKS)));
    await stands(looks, before);
    await inTurn([talks, looks], met);

    /**
     * Shoots both pages at one instant, `later` than now. No more of the press
     * under way is heard after, the microphone being ahead of the clock by then.
     */
    const shoot = async (what: string, later = 0): Promise<void> => {
      await hurry(worldNow() + later, 0);
      const whose = [
        { page: talks, name: 'own' },
        { page: looks, name: 'seen' },
      ];
      await inTurn(whose, async ({ page, name }) => {
        await page.drawAt(SHOT);
        await page.drawn(6);
        await page.shoot(path.join(FRAMES, `talk-${what}-${name}.jpg`));
        await page.drawAt(TALKING);
      });
      await hurry(worldNow(), 1);
    };

    /** Has the key held till `looks` is told of `count` signs. */
    const talkFor = async (count: number): Promise<void> => {
      await talks.hold('KeyR');
      await once(
        async () => (await signsTo(looks)).length >= count,
        `${String(count)} signs were never told of`,
      );
    };
    const letGo = async (): Promise<void> => {
      await talks.release('KeyR');
      await once(
        async () => (await talkTo(looks)).at(-1)?.talk === 'hush',
        'The key was never told to be let go',
      );
    };

    /** Resolves once whoever talks is told whether anybody hears them, and that it `is` so. */
    const heardBy = async (is: boolean, orElse: string): Promise<void> =>
      once(async () => (await isHeard(talks)) === is, orElse);

    await sounds(looks);
    await shoot('met');
    await talkFor(25);
    await heardBy(true, 'Whoever talks is not told that somebody hears');
    const signs = await signsTo(looks);
    assert.ok(
      signs.every(({ at }, i) => at > (signs[i - 1]?.at ?? -1)),
      'the signs of one press come in order',
    );
    await shoot('full');
    await looks.press('KeyX');
    await heardBy(false, 'The one muted is told that somebody hears');
    await shoot('muted');
    await looks.press('KeyX');
    await heardBy(true, 'Pressed again, the key undid nothing');
    await letGo();

    await timed(talks, looks);
    await talks.hold('KeyR');
    await once(
      async () => (await stretchesOn(looks)) >= STRETCHES,
      'Whoever talks was never heard',
    );
    process.stdout.write(
      `from mouth to ear, ${await delayBetween(talks, looks)}\n`,
    );
    await shoot('heard');
    await letGo();
    // A press no frame has held up ends for others when it does.
    await talkFor(15);
    await letGo();
    await shoot('hushed', POPPED_MS);

    await stands(looks, eyeOn(room, BEHIND.u, BEHIND.v, headAt(TALKS)));
    await sounds(looks);
    await inTurn([talks, looks], met);
    await talkFor(25);
    await once(async () => isSent(looks), 'Whoever talks was never heard');
    await shoot('behind');
    const muteAll = async (): Promise<void> => {
      await looks.hold('KeyX');
      await sleep(HELD_MS);
      await looks.release('KeyX');
    };
    await muteAll();
    await heardBy(false, 'Not everybody was muted');
    await shoot('nobody');
    await muteAll();
    await heardBy(true, 'Nobody was had back');
    await letGo();
  },
  [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${microphone}`,
  ],
);
fs.rmSync(kept, { recursive: true, force: true });
