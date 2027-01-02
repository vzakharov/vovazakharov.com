/**
 * The one home of any member that types in more than one slice declare, which
 * `pnpm type-overlap` holds. A base declared in one module alone stays there.
 * Names follow the families in `scripts/type-overlap-check.README.md`.
 */

import type { ReactNode } from 'react';

export type Named = { name: string };

export type WithId = { id: string };

/** A file named by path or by the name it is served under. */
export type WithFile = { file: string };

export type Titled = { title: string };

/** A box's width and height: an image's intrinsic pixel size, which reserves its box before it loads, or a drawn part's. */
export type Sized = WithWidth & WithHeight;

/** A box's width alone. */
export type WithWidth = { width: number };

/** A box's height alone. */
export type WithHeight = { height: number };

/** Releases whatever the holder bound or allocated; the holder is spent after. */
export type CanDispose = { readonly dispose: () => void };

/** Resolves once what the holder has under way is done, or has failed to be. */
export type CanSettle = { settled: () => Promise<void> };

/** The item selected, by id; `undefined` while none is. */
export type WithSelected = { selected: string | undefined };

/** A title that may be absent — a document's is derived, so it exists only once read. */
export type MaybeTitled = { title?: string };

export type Described = { description: string };

/** A heading and the prose under it — what a card shows, and what a feed lists. */
export type Summarized = Titled & Described;

/** A date as frontmatter spells it, ISO `YYYY-MM-DD`. */
export type Dated = { date: string };

/** How long a thing lasts, in seconds — a recording's, in whole ones. */
export type Timed = { seconds: number };

/** How long a thing lasts, or has gone on, in the ticks of its module's clock. */
export type Ticked = { ticks: number };

/** When a thing happens, on its module's clock: a mouse's run, a stretch of speech. */
export type Stamped = { at: number };

/** When a thing is over, on its module's clock: a sound on a tape, a token's leave. */
export type Ending = { endsAt: number };

/** How far along a thing is, from 0 to 1: a run to its door, a round to its aim. */
export type WithProgress = { progress: number };

/** How fast a thing goes, in its module's units a second. */
export type WithSpeed = { speed: number };

/** Which column a thing is in, of a grid's or a track's. */
export type WithColumn = { column: number };

/** Which floor of the cube: an eye's, a machine's with a table of scores; null for one off all of them, as the arcade's own page is. */
export type WithNullableFloor = { floor: number | null };

/** Which of a numbered lot a way starts from: a worm's mushroom, a wire's neuron. */
export type WithSource = { source: number };

/** Where a ramp between two values starts: a turn of the light's duskness, a halo's full-opacity reach, a ring's fill. */
export type Ramped = { from: number };

/** Where a ramp between two values ends: a halo's farthest reach, a ring's fill. */
export type Aimed = { to: number };

/** Both ends of a ramp or a stretch: a halo's reach, a shot's time on screen. */
export type Ranged = Ramped & Aimed;

/** How far a thing reaches across, in its module's units. */
export type WithWide = { wide: number };

/** How tall a thing stands, in its module's units. */
export type WithTall = { tall: number };

/** What a thing is inked with, as its module numbers its inks or measures its lines. */
export type WithInk = { ink: number };

/** How many samples a second a sound holds: a FLAC's stream, a rendered pre-roll. */
export type SampleRated = { sampleRate: number };

/** Whether a recording carries the explicit-content mark. */
export type Rated = { explicit: boolean };

/** A turn, in radians: a door's leaf off its wall, a mottle on its plane. */
export type Angled = { angle: number };

/** What a thing is looked up or cached by: a second's plaques, a cell's name. */
export type WithKey = { key: string };

/** How far a thing is turned, in radians: a mushroom drawn off upright, the far side of a portal about the vertical. */
export type Turned = { turn: number };

/** What a reproducible random draw starts from: the same seed, the same result. */
export type Seeded = { seed: number };

/** A box something is scattered across, the same way each time its seed is: a fall of pills, a wall of tallies. */
export type Strewn = Sized & Partial<Seeded>;

/** A place in a counted series — a meadow, a plate. */
export type Numbered = { number: number };

/** The number a thing is rolled from, in as many digits as it takes: an arcade machine's game, a race. */
export type WithNumber = { number: string };

/** How many there are: of a kind in a game, of the vertices in a run. */
export type Counted = { count: number };

/** How far from what is known a thing is thrown, from 0 to 1: a machine's game, a floor's lettering. */
export type Strange = { strangeness: number };

/** The short name a thing is shown or logged under. */
export type Labeled = { label: string };

/** What a thing tells in words: a line of instructions, a badge. */
export type Saying = { says: string };

export type CanClose = { close: () => void };

/** What a control does when pressed. */
export type Clickable = { onClick: () => void };

/** An absolute address. */
export type WithUrl = { url: string };

/** The URL of a recording's audio file. */
export type WithAudio = { audio: string };

/** The code of the language a thing is in. */
export type WithLanguage = { language: string };

/** A repo-relative path to the file a thing was read from. */
export type WithFilePath = { filePath: string };

/** Hears a failure that happens past the call that set the holder up. */
export type WithOnError = { onError: (error: Error) => void };

/** Hears that whoever is looking at the holder — a dialog — asked to close it. */
export type WithOnClose = { onClose: () => void };

/** A window its owner opens, and is told to close. */
export type Openable = WithOnClose & { opened: boolean };

/** A scene a script waits on: resolves once its first frame is drawn. */
export type Readying = { ready: () => Promise<void> };

/** What is drawn on a canvas of its own. */
export type WithCanvas = { canvas: HTMLCanvasElement };

/** What can be stopped — a voice, a player's decks, a download. */
export type Hushing = { stop: () => void };

/** What can be halted and gone on with from there: a player's track, a race. Nothing happens if it already is. */
export type Pausing = { pause: () => void };

/** The name of a file within its collection or directory. */
export type WithFileName = { fileName: string };

/** Where a file sits, relative to whatever root holds it. */
export type WithPath = { path: string };

/** A site-root path, as a page or a feed is addressed. */
export type Routed = { route: string };

/** Rendered or authored text, as opposed to a title or a label. */
export type WithText = { text: string };

/** The sentences a piece opens with, there to make one want the rest. */
export type WithLede = { lede: string };

/** What was typed, as typed — before anything is made of it. */
export type Typed = { typed: string };

/** The one line under a name — what is on offer, said once. */
type WithTagline = { tagline: string };

/** A name and the line it is billed under: a site's identity, a card's header. */
export type Billed = Named & WithTagline;

/** Extra classes a caller merges into the component's own. */
export type WithOptionalClassName = { className?: string };

/** What a wrapper component renders inside itself. */
export type WithChildren = { children: ReactNode };

/** The same, for a wrapper that stands on its own when nothing is put in it. */
export type WithOptionalChildren = { children?: ReactNode };

/** A heading handed in rendered, for a component to set where its layout puts it. */
export type Headed = { heading: ReactNode };

/** Whom a page credits, in place of the site's author. */
export type MaybeBylined = { byline?: ReactNode };

/** A heading and whatever renders under it. */
export type TitledBlock = Titled & WithChildren;

/** Content and the name its control goes by. */
export type LabeledBlock = Labeled & WithChildren;

/** Where an anchor points. */
export type WithLink = { href: string };

/** An anchor whose label is a string rather than markup. */
export type LabeledLink = Labeled & WithLink;

/** The URL an element loads its media from. */
export type Sourced = { src: string };

/** Where an anchor points, when there is anywhere — a card that is only a card states no `href`. */
export type WithOptionalLink = { href?: string };

/** The muted line above a title, saying what the thing under it is before it is read. */
export type WithOptionalEyebrow = { eyebrow?: string };

/**
 * One of a page's own files: where `public/` serves it, and what a saved copy
 * is called — its path under the site, dot-joined, so the file says what it is
 * and whose once it has left the browser. Only an anchor's `download` can set
 * that name; a static export has no `Content-Disposition` to set it with.
 */
export type DocumentFile = WithLink & { download: string };

/**
 * Paper's copy of a link: absolute, because the page leaves the browser that
 * resolved it, and spelled without the scheme, which tells a reader holding
 * paper nothing. `printedUrl` builds one; a component takes one to render.
 */
export type PrintedLink = WithLink & WithText;

/** What a Next route hands the page it resolves to, its segments still raw. */
export type WithParams<Params> = { params: Promise<Params> };

/** An anchor whose content is its own label — markup rather than a string. */
export type Anchored = WithLink & WithChildren;

/**
 * A key either present with a value or wholly absent. Unlike a plain
 * `{ key?: Value }`, there is no present-but-`undefined` middle state — a reader
 * tests the key's presence, never a nullable slot.
 */
export type PresentOrAbsent<Key extends string, Value> =
  | Record<Key, Value>
  | Partial<Record<Key, never>>;
