/** The bench: a cabinet that plays whatever sentence it is given. */
import {
  type Genome,
  moveOf,
  readSentence,
  type Said,
  spell,
  type Verdict,
} from '@/arcade/entities/game';
import { sessionOf } from '@/arcade/widgets/machine';
import { blankGlass, type Glass } from '@/arcade/shared/glass';

import { type Answer, type Ask, CRITIC_SEED } from './asks';
import { type Cabinet, cabinetOf } from './cabinet';
import { choicesOf } from './choices';
import { handsOn } from './hands';
import { type Listed, recall, remember } from './shelf';
import { plainly, players, summed, troubleOf } from './telling';

/** The critic's own script, and the games it liked while the page was built: put in by the build. */
declare const CRITIC_SCRIPT: string;
declare const CLASSICS: readonly Listed[];
declare const FRESH: readonly Listed[];

const at = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const found = document.querySelector<T>(`#${id}`);
  if (found === null) throw new Error(`Not on the page: ${id}`);
  return found;
};

const sentence = at<HTMLTextAreaElement>('sentence');
const number = at<HTMLInputElement>('number');
const heat = at<HTMLInputElement>('heat');
const glassAt = at<HTMLCanvasElement>('glass');
const hands = handsOn(at('stick'), at('press'));

let cabinet: Cabinet | null = null;
let verdict: Verdict | null = null;
let session: ReturnType<typeof sessionOf> | null = null;
let isDemo = false;
let shownFor = 0;
let isMute = recall('mute', false);
let sound: AudioContext | null = null;

const criticUrl = URL.createObjectURL(
  new Blob([CRITIC_SCRIPT], { type: 'text/javascript' }),
);

/** One who works beside the page, dropping what it was at when asked anew. */
function helper(hear: (answer: Answer) => void): (ask: Ask) => void {
  let worker: Worker | null = null;
  return (ask) => {
    worker?.terminate();
    worker = new Worker(criticUrl);
    worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => {
      hear(data);
    });
    worker.postMessage(ask);
  };
}

function showVerdict(): void {
  at('critic').replaceChildren(
    ...players(verdict).map(([who, how]) => {
      const box = document.createElement('div');
      const name = document.createElement('b');
      const said = document.createElement('span');
      name.textContent = who;
      said.textContent = how;
      box.append(name, said);
      return box;
    }),
  );
  at('verdict').textContent = summed(verdict);
  at<HTMLButtonElement>('demo').disabled = (verdict?.moves.length ?? 0) === 0;
}

const judge = helper((answer) => {
  if (answer.to !== 'judge' || answer.text !== cabinet?.text) return;
  ({ verdict } = answer);
  showVerdict();
});

/** The buttons for `words` in a box, those among `held` down. */
function chips(
  box: HTMLElement,
  words: ReadonlyArray<{ name: string; hint: string; isHeld?: boolean }>,
  press: (nth: number) => void,
): void {
  box.replaceChildren(
    ...words.map(({ name, hint, isHeld }, nth) => {
      const chip = document.createElement('button');
      chip.className = 'chip';
      chip.textContent = name;
      chip.title = hint;
      if (isHeld !== undefined) {
        chip.setAttribute('aria-pressed', String(isHeld));
      }
      chip.addEventListener('click', () => {
        press(nth);
      });
      for (const looking of ['pointerenter', 'focus'] as const) {
        chip.addEventListener(looking, () => {
          at('gloss').textContent = `${name}: ${hint}`;
        });
      }
      return chip;
    }),
  );
}

function showWords(
  genome: Genome,
  said: { number: string; heat: number },
): void {
  const rows = choicesOf(genome, said.number).flatMap(({ before, words }) => {
    const label = document.createElement('b');
    label.textContent = before;
    const box = document.createElement('div');
    box.className = 'chips';
    chips(box, words, (nth) => {
      const picked = words[nth];
      if (picked !== undefined) load(spell(picked.makes, said), true);
    });
    return [label, box];
  });
  at('words').replaceChildren(...rows);
}

function silence(): void {
  session?.dispose();
  session = null;
}

/** Puts `text`'s game into the cabinet; the box is written over only where `isWritten`. */
function load(text: string, isWritten: boolean): void {
  const made = cabinetOf(text);
  if (!('game' in made)) {
    at('trouble').textContent = troubleOf(made);
    if (isWritten) sentence.value = text;
    return;
  }
  at('trouble').textContent = '';
  if (isWritten) sentence.value = made.text;
  if (made.text === cabinet?.text) return;
  silence();
  [cabinet, verdict, shownFor] = [made, null, 0];
  const reading = readSentence(made.text);
  number.value = reading.number;
  heat.value = String(reading.heat);
  at('heated').textContent = String(reading.heat);
  document.documentElement.style.setProperty('--glow', made.glow.join(' '));
  const sign = blankGlass(320, 80);
  made.picture.marquee(sign);
  put(at<HTMLCanvasElement>('marquee'), sign);
  at('plain').textContent = plainly(made.genome);
  showWords(made.genome, reading);
  showVerdict();
  judge({ ask: 'judge', text: made.text });
  const { hash } = globalThis.location;
  const own = `#${made.text.replaceAll(/[ .]/g, '-').replace('#', '')}`;
  if (hash !== own) globalThis.history.replaceState(null, '', own);
  remember('last', made.text);
}

function put(canvas: HTMLCanvasElement, glass: Glass): void {
  const { pixels, wide, tall } = glass;
  canvas
    .getContext('2d')
    ?.putImageData(new ImageData(pixels, wide, tall), 0, 0);
}

function showShelf(): void {
  const shelf = recall<Listed[]>('shelf', []);
  at('shelfhead').hidden = shelf.length === 0;
  list(at('shelf'), shelf);
}

function list(box: HTMLElement, games: readonly Listed[]): void {
  chips(
    box,
    games.map(({ name, text }) => ({ name, hint: text })),
    (nth) => {
      const game = games[nth];
      if (game === undefined) return;
      load(game.text, true);
      glassAt.focus({ preventScroll: true });
    },
  );
}

/**
 * The page's one audio context, let sound. A browser may allow it only from
 * within a press itself, so every press asks.
 */
function audible(): AudioContext {
  if (sound === null) {
    // A phone's silent switch is for its ringing, not for a game somebody plays.
    const { audioSession } = navigator as { audioSession?: { type: string } };
    if (audioSession !== undefined) audioSession.type = 'playback';
    sound = new AudioContext();
  }
  if (sound.state !== 'running') void sound.resume();
  return sound;
}

function start(asDemo: boolean): void {
  if (cabinet === null) return;
  silence();
  const { game, picture, words, text } = cabinet;
  const context = isMute ? null : audible();
  const voice = context && cabinet.sound.play(context, context.destination);
  isDemo = asDemo;
  session = sessionOf({
    acts: [{ game, picture, inside: null }],
    voiceOf: () => voice,
    seed: asDemo ? CRITIC_SEED : 1 + Math.floor(performance.now()),
    says: { won: () => words.won, lost: () => words.lost },
  });
  if (asDemo) return;
  glassAt.focus({ preventScroll: true });
  const shelf = recall<Listed[]>('shelf', []).filter(
    (one) => one.text !== text,
  );
  remember('shelf', [{ name: words.title, text }, ...shelf].slice(0, 24));
  showShelf();
}

const glass = blankGlass();

/** What the glass shows while nobody plays: the title and the card by turns. */
function attract({ picture }: Cabinet): void {
  const isCard = shownFor % 14 > 6;
  picture.paint(
    isCard
      ? { show: 'card', kin: '', seconds: shownFor }
      : { show: 'title', prompt: 'PRESS BUTTON', seconds: shownFor },
    glass,
  );
}

function tell(): void {
  const [title, line] = [
    at('now').querySelector('b'),
    at('now').querySelector('span'),
  ];
  if (title === null || line === null || cabinet === null) return;
  title.textContent = cabinet.words.title;
  const standing = session?.standing();
  line.textContent =
    standing === undefined
      ? 'Press the button to play'
      : isDemo
        ? 'The expert is playing. Press the button to take over'
        : `Round ${String(standing.round)}, ${String(Math.round(standing.progress * 100))}% there`;
}

let last = performance.now();
let wasHeld = 0;

function frame(now: number): void {
  const gone = (now - last) / 1000;
  last = now;
  const held = hands();
  const isPressed = (held & 16) !== 0 && (wasHeld & 16) === 0;
  wasHeld = held;
  const knob = document.querySelector<HTMLElement>('#stick i');
  if (knob !== null) {
    const across = Number((held & 2) !== 0) - Number((held & 1) !== 0);
    const down = Number((held & 8) !== 0) - Number((held & 4) !== 0);
    knob.style.transform = `translate(${String(across * 17)}px,${String(down * 17)}px)`;
  }
  at('press').classList.toggle('down', (held & 16) !== 0);
  if (cabinet !== null) {
    if (isPressed && (session === null || isDemo)) start(false);
    if (session === null) {
      shownFor += gone;
      attract(cabinet);
    } else {
      const { design } = cabinet;
      const moves = verdict?.moves ?? [];
      session.run(
        Math.min(0.2, gone),
        isDemo ? (tick) => moves[Math.floor(tick / moveOf(design))] ?? 0 : held,
      );
      session.paint(glass);
      const isDemoDone = isDemo && session.standing().status !== 'playing';
      if (session.isOver() || (isDemoDone && (shownFor += gone) > 2.2)) {
        silence();
        shownFor = 0;
      }
    }
    put(glassAt, glass);
    tell();
  }
  requestAnimationFrame(frame);
}

/** A sentence with one of its numbers changed. */
function turned(change: { number?: string; heat?: number }): void {
  const { said, ...numbers } = readSentence(cabinet?.text ?? sentence.value);
  load(spell(said satisfies Said, { ...numbers, ...change }), true);
}

const roll = helper((answer) => {
  const button = at<HTMLButtonElement>('roll');
  if (answer.to === 'binned') {
    button.textContent = `Rolling, ${String(answer.count)} in the bin`;
    return;
  }
  if (answer.to !== 'roll') return;
  button.disabled = false;
  button.textContent = 'Roll a new one';
  load(answer.text, true);
  glassAt.focus({ preventScroll: true });
});

let typing = 0;
sentence.addEventListener('input', () => {
  clearTimeout(typing);
  typing = setTimeout(() => {
    load(sentence.value, false);
  }, 350) as unknown as number;
});
at('play').addEventListener('click', () => {
  load(sentence.value, true);
  if (at('trouble').textContent === '') start(false);
});
at('roll').addEventListener('click', () => {
  const button = at<HTMLButtonElement>('roll');
  button.disabled = true;
  button.textContent = 'Rolling';
  const [thrown = 0] = globalThis.crypto.getRandomValues(new Uint32Array(1));
  roll({ ask: 'roll', from: thrown % 1_000_000 });
});
at('demo').addEventListener('click', () => {
  shownFor = 0;
  start(true);
});
at('copy').addEventListener('click', () => {
  navigator.clipboard.writeText(cabinet?.text ?? sentence.value).then(
    () => {
      at('copy').textContent = 'Copied';
      setTimeout(() => (at('copy').textContent = 'Copy'), 1200);
    },
    () => {
      sentence.select();
    },
  );
});
const showMute = (): void => {
  at('mute').textContent = isMute ? 'Sound: off' : 'Sound: on';
};
at('mute').addEventListener('click', () => {
  isMute = !isMute;
  remember('mute', isMute);
  if (isMute) void sound?.suspend();
  else void sound?.resume();
  showMute();
});
at('again').addEventListener('click', () => {
  turned({ number: String(Number(number.value) + 1) });
});
number.addEventListener('change', () => {
  const digits = number.value.replaceAll(/\D/g, '');
  turned({ number: digits === '' ? '1' : digits });
});
heat.addEventListener('change', () => {
  turned({ heat: Number(heat.value) });
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void sound?.suspend();
  else if (!isMute) void sound?.resume();
});

for (const press of ['pointerdown', 'pointerup', 'keydown'] as const) {
  document.addEventListener(press, () => {
    if (!isMute) audible();
  });
}

showMute();
list(at('classics'), CLASSICS);
list(at('fresh'), FRESH);
showShelf();
const asked = decodeURIComponent(globalThis.location.hash.slice(1))
  .replace(/heat-(\d+)-(\d+)$/, 'heat $1.$2')
  .replaceAll('-', ' ');
load(asked === '' ? recall('last', FRESH[0]?.text ?? '#2') : asked, true);
if (cabinet === null) load(FRESH[0]?.text ?? '#2', true);
requestAnimationFrame(frame);
