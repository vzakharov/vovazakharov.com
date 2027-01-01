/** The page of `artifact:wake`: each creature's drawing, how long until it is out, and its nights ahead. */
import './page.css';

import { restroomTime } from '@/cube/entities/world';

import { type Night, nightsFrom, shownSchema, type Waking } from './nights';

const HOUR_MS = 3_600_000;
/** How many hours the strips show, and how many nights the tables do. */
const AHEAD = { hours: 12, nights: 8 } as const;

function byId(id: string): HTMLElement {
  const element = document.querySelector(`#${id}`);
  if (!(element instanceof HTMLElement)) throw new Error(`No #${id} here`);
  return element;
}

const { stirs, host, wakings } = shownSchema.parse(
  JSON.parse(byId('shown').textContent),
);

/** An element of `tag` with a class of its own and `inside` it, text or more elements. */
function el<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className: string,
  ...inside: ReadonlyArray<Node | string>
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  if (className !== '') element.className = className;
  element.append(...inside);
  return element;
}

const hourly = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});
const daily = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

/** `ms` as a countdown says it: to the second only when it is near. */
function left(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const [hours, minutes] = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
  ];
  if (hours > 0) return `${String(hours)} h ${String(minutes)} min`;
  if (minutes >= 5) return `${String(minutes)} min`;
  return `${String(minutes)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Where a restroom is, its key being `floor/x/y`. */
function placeOf({ restroom }: Waking): string {
  const [floor, ...room] = restroom.split('/');
  return `Floor ${floor ?? ''}, room ${room.join('/')}`;
}

/** What a card says at `now` of a `night` going on or ahead: its state, and what comes of it. */
function saidOf({ stirsAt, outAt, backAt }: Night, now: number) {
  if (now >= outAt)
    return {
      state: 'is-out',
      says: 'Out now',
      next: `Back on the paper at ${hourly.format(backAt)}, ${left(backAt - now)} left`,
    };
  const until = `until ${hourly.format(backAt)}`;
  if (now >= stirsAt)
    return {
      state: 'is-stirring',
      says: `Out in ${left(outAt - now)}`,
      next: `Stirring in the paper; out ${until}`,
    };
  return {
    state: '',
    says: `Out in ${left(outAt - now)}`,
    next: `Stirs at ${hourly.format(stirsAt)}, out at ${hourly.format(outAt)} ${until}`,
  };
}

/** An SVG element of `tag` with `attributes`. */
function svg<Tag extends keyof SVGElementTagNameMap>(
  tag: Tag,
  attributes: Readonly<Record<string, number | string>>,
): SVGElementTagNameMap[Tag] {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes))
    element.setAttribute(name, String(value));
  return element;
}

/** The colour of a clock's rim, its ticks and its hour hand. */
const PEN = 'var(--pen)';

/** A line of a clock's face, straight up from its middle between two distances from it. */
const stick = (
  from: number,
  to: number,
  width: number,
  colour = PEN,
): SVGLineElement =>
  svg('line', {
    x1: 50,
    x2: 50,
    y1: 50 - from,
    y2: 50 - to,
    'stroke-width': width,
    stroke: colour,
    'stroke-linecap': 'round',
  });

const turned = (line: SVGLineElement, turn: number): void => {
  line.setAttribute('transform', `rotate(${String(360 * turn)} 50 50)`);
};

/** A clock's face, and the way to set it to an hour. */
function clockFace() {
  const face = svg('svg', {
    viewBox: '0 0 100 100',
    class: 'clock',
    role: 'img',
    'aria-label': 'The restroom’s own clock',
  });
  const rim = svg('circle', {
    cx: 50,
    cy: 50,
    r: 46,
    fill: '#fffdf4',
    stroke: PEN,
    'stroke-width': 5,
  });
  const ticks = Array.from({ length: 12 }, (_, hour) => {
    const isQuarter = hour % 3 === 0;
    const mark = stick(41, isQuarter ? 31 : 36, isQuarter ? 4 : 2);
    turned(mark, hour / 12);
    return mark;
  });
  const [hours, minutes] = [stick(-4, 23, 6), stick(-6, 35, 3, 'var(--out)')];
  face.append(rim, ...ticks, hours, minutes);
  return {
    face,
    set: (oclock: number) => {
      turned(hours, oclock / 12);
      turned(minutes, oclock % 1);
    },
  };
}

/** A creature's sheet of paper, and the way to have it say how things stand at an instant. */
function cardOf(waking: Waking) {
  const { pace, whatItIs, picture, link } = waking;
  const { face, set } = clockFace();
  const says = el('div', 'now');
  const then = el('div', 'then');
  const image = el('img', '');
  image.src = picture;
  image.alt = 'The drawing it climbs out of';
  const go = el('a', '', 'Go and stand in front of it');
  go.href = link;
  go.target = '_blank';
  go.rel = 'noopener';
  const title = el('h3', '', whatItIs, el('small', '', placeOf(waking)));
  const card = el(
    'article',
    '',
    el('div', 'top', title, face),
    el('div', '', says, then),
    image,
    go,
  );
  return {
    card,
    tell: (now: number) => {
      const [night] = nightsFrom(pace, stirs, { epochMs: now }, 1);
      if (night === undefined) return;
      const said = saidOf(night, now);
      card.className = said.state;
      says.textContent = said.says;
      then.textContent = said.next;
      set(restroomTime(pace, { epochMs: now }).oclock);
    },
  };
}

/** The strip of `waking`'s nights in the hours from `now`. */
function stripOf(waking: Waking, now: number): HTMLElement {
  const share = (at: number) => (100 * (at - now)) / (AHEAD.hours * HOUR_MS);
  const bar = (kind: string, from: number, to: number) => {
    const strip = el('i', kind);
    strip.style.left = `${String(share(from))}%`;
    strip.style.width = `${String(share(to) - share(from))}%`;
    return strip;
  };
  // No clock is fast enough to have more nights than these in the time shown.
  const nights = nightsFrom(waking.pace, stirs, { epochMs: now }, 18);
  const bars = nights
    .filter((night) => share(night.stirsAt) < 100)
    .flatMap((night) => [
      bar('stirs', night.stirsAt, night.outAt),
      bar('out', night.outAt, night.backAt),
    ]);
  return el(
    'div',
    'row',
    el('span', '', placeOf(waking)),
    el('div', 'track', ...bars),
  );
}

/** The hours under the strips, every second or third of them. */
function hoursFrom(now: number): HTMLElement[] {
  const every = window.innerWidth < 700 ? 3 : 2;
  const hour = new Date(now);
  hour.setMinutes(0, 0, 0);
  return Array.from({ length: AHEAD.hours }, (_, nth) => {
    const at = hour.getTime() + (nth + 1) * HOUR_MS;
    return { at, share: (at - now) / (AHEAD.hours * HOUR_MS) };
  })
    .filter(
      ({ at, share }) =>
        new Date(at).getHours() % every === 0 && share > 0.03 && share < 0.97,
    )
    .map(({ at, share }) => {
      const mark = el('span', '', hourly.format(at));
      mark.style.left = `${String(100 * share)}%`;
      return mark;
    });
}

const row = (cell: 'td' | 'th', ...texts: readonly string[]): HTMLElement =>
  el('tr', '', ...texts.map((text) => el(cell, '', text)));

/** The table of `waking`'s nights from `now`, under the days they fall on. */
function tableOf(waking: Waking, now: number): HTMLElement {
  let day = '';
  const nights = nightsFrom(waking.pace, stirs, { epochMs: now }, AHEAD.nights);
  const rows = nights.flatMap(({ stirsAt, outAt, backAt }) => {
    const on = daily.format(stirsAt);
    const isNew = on !== day;
    day = on;
    const times = [stirsAt, outAt, backAt].map((at) => hourly.format(at));
    return [...(isNew ? [row('th', on)] : []), row('td', ...times)];
  });
  return el(
    'table',
    '',
    el('caption', '', placeOf(waking)),
    row('th', 'Stirs', 'Out', 'Back'),
    ...rows,
  );
}

const cards = wakings.map((waking) => cardOf(waking));
byId('sheets').replaceChildren(...cards.map(({ card }) => card));
byId('host').textContent = host;
const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();
if (timeZone !== '') byId('zone').textContent = timeZone.replaceAll('_', ' ');

function tick(): void {
  const now = Date.now();
  for (const { tell } of cards) tell(now);
}

function plan(): void {
  const now = Date.now();
  const each = (draw: (waking: Waking, at: number) => HTMLElement) =>
    wakings.map((waking) => draw(waking, now));
  byId('rows').replaceChildren(...each(stripOf));
  byId('hours').replaceChildren(...hoursFrom(now));
  byId('lists').replaceChildren(...each(tableOf));
}

tick();
plan();
setInterval(tick, 1000);
setInterval(plan, 60_000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  tick();
  plan();
});
