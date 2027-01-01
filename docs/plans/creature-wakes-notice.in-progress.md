# Telling a player that what they drew is waking up

## What is asked

- **a** — notify players in the game once their creature is live for the first
  time: deployed, and about to awaken.
- **b** — from now on, when a drawing is pinned, offer to notify its player by
  push in their browser. For those with push on, the push replaces the notice in
  the game.
- **c** — whoever follows either one also gets a toast in the game, saying that
  they can track their creature's timetable at `/cube/creatures`.

## What a player sees

1. **Pinning.** The drawing goes up, and a card asks whether they want to hear
   of it. Yes brings the browser's own permission prompt; no asks again at the
   next pinning. The card is not shown where it could do nothing: push already
   on, push refused in the browser, or a browser without it (on an iPhone,
   Safari has push only for a site added to the home screen).
2. **The evening their creature first stirs** (4–12 real minutes before its
   nightfall, by that restroom's own clock):
   - push on → a notification, the cube open or not;
   - push off → a line over the walk with "Take me there" in it, shown while the
     drawing stirs or its creature is out. They were not in the cube that
     evening → the next one they are in it for.
3. **Following either.** They stand in the stall in front of their drawing. That
   trip costs nothing, once per creature, with the usual ten seconds to go back.
4. **Once there, the toast**, a link to that creature's card at
   `/cube/creatures#<name>`, opening in a new tab so the walk is not lost.

Each creature is told of once. A line ignored for its full minute, or a
notification shown and swiped away, counts as told.

### Copy, as proposed

- **The card** — "Want to hear if anything comes of it?" / "This browser can
  tell you, even with the cube closed." / "Notify me" · "Not now". The pinning
  consent already says a drawing "might turn into something else", and this
  gives away no more than that.
- **The line, stirring** — "Something you drew is about to wake up." / "Take me
  there"
- **The line, already out** — "Something you drew is up and about." / "Take me
  there"
- **The push** — "The Cube" / "Something you drew is waking up." One wording,
  true on either side of nightfall, since a push can come late.
- **The toast** — "It keeps its own hours. See its timetable."

## Decisions

The first four are the operator's.

1. **Push is offered on a card of its own after pinning.** Not inside the CC0
   dialog: whoever ticked "Don't ask me again" never sees that dialog, and those
   are the players who pin most.
2. **The trip is free, once per creature**, as redeeming a cubon is. Charging
   the teleportation tax for answering our own invitation would be rude, and a
   player without the cubles could not come.
3. **Only creatures that come alive after this ships are told of**, that being
   less to build: the row is written where `comesAlive` gives a drawing its
   creature, which for the three alive today it has already done.
4. **The line is due from the moment the drawing stirs until five real minutes
   before its creature is back on the paper.** The creature is out 15–48 real
   minutes, and a player who comes in then sees the line too, but is not sent
   for the last few seconds of it. A push keeps to the same end: it expires
   then, not at dawn.
5. **A push is repeated each evening until a browser has shown it**, since most
   are closed at any one evening. Each expires with the evening it is for, so
   nobody is told of a waking hours after it. Where none is shown in the 14 days
   after the creature came alive, the line in the game takes over.
6. **A push carries no content.** The words are fixed in the service worker, so
   nothing about a player or a creature passes through Google, Mozilla,
   Microsoft or Apple, and there is no encryption code to keep. Checked against
   WebKit's source: `PushService.mm` hands a push of `ContentEncoding::Empty` on
   ahead of any decryption, and Apple's documentation allows the header to be
   left out for an empty payload.
7. **The server makes its own signing key** (VAPID, P-256) on first waking and
   keeps it in its SQL: no secret for the operator to add. Its contact address
   is `https://vovazakharov.com`, not an email.
8. **The sheet says CC0 to whoever is no longer asked.** Under the button that
   pins, a player who ticked "Don't ask me again" reads "Pinning gives it away
   under CC0.", CC0 linked, so that every drawing goes up with its terms in
   view: one tick long ago is a weak ground for giving away what was not yet
   drawn. It lives in `play/jotter`, and the privacy page's "Your drawings" says
   so.
9. **No off switch in the game.** The browser's own setting for the site is one,
   and signing out or deleting one's data ends it too.

## How it works

### What the server keeps

Three private tables, beside `taken` and `waiting` in `entities/ledger`, none of
them ever an entry of the public ledger:

- **`woken`** — creature (key), account, `aliveAt`, `pushedUntil` (when the last
  push about it runs out), `isShown` (a browser has shown one). The row goes
  once its player has visited, or has read the line; shown by a push, it stays
  for the click that may follow.
- **`notified`** — a browser's push address (key), account, `seenAt`. One row
  per browser; an address belongs to whoever signed in there last.
- **`push_key`** — the one key pair.

`comesAlive` writes a `woken` row in the one place it gives a player's drawing
its creature, in the same transaction; a creature that leaves `CREATURES` loses
its row, so its return is news again. `ledger.drop` deletes an account's rows
from both tables. A drawing hidden since is skipped (`madeOf` is null for it).

### When

`nightsFrom` and `stateOf` (now `wakingAt`) move from `pages/creatures` to
`entities/world`, beside the restrooms' own clocks and as low as the server's
orders can reach, so its alarm, the line over the walk and the public timetable
read one clock from one place. `showingAt` is the part of a night somebody is
still sent to see it in.

- **The page decides on its own when to show the line.** The server only says
  which creatures its player has yet to hear of; the page knows the hour, and
  shows a creature only if its own build has it. That makes "deployed" exact: a
  tab left open from before the deploy stays silent until it is reloaded.
- **The server decides when to push**, at `stirsAt`, through the alarm it
  already has: `tick()` takes the minimum over what is next due. A creature's
  first push waits until 30 minutes after it came alive, because the Worker
  deploys ahead of the page.

### Between page and server

- `welcome` gains `woken` (creatures yet to be told of) and `pushKey`. While the
  player has a browser to push to, `woken` is empty, which is how push replaces
  the line.
- News `woken`, to all of a player's pages whenever the list changes, as `taken`
  is.
- Orders: `notify` `{ endpoint, isWanted }`; `woke` `{ creature }`, the line has
  been read; `visit` `{ creature? }`, answered with the creature and its room.
  `visit` checks that the creature is the player's, carries them there and
  waives the tax, and the row goes with it: a second one is denied `gone`. With
  no creature named, as from a push, it is the one pushed last. `woke` about a
  creature not theirs changes nothing and says nothing.
- `POST /shown` `{ endpoint }`, from the service worker: the last push sent to
  that browser's player was seen. The address is a secret only that browser and
  we hold, so it is its own credential. A player has one push out at a time; one
  about a second creature of theirs waits until the first has run out, which
  keeps an empty push unambiguous. The case will come up: two of today's three
  drawings were pinned four and a half minutes apart.

**A server that posts to an address a client gave it** is a hole unless the
address is checked: `notify` takes only `https` on the hosts of the four push
services (FCM, Mozilla, Windows, Apple), and refuses the rest. A player has at
most 10 browsers on; an eleventh drops the one seen longest ago.

**Answers from a push service**: 404 and 410 drop the address, and with the last
one gone the line in the game is back. Anything else is logged with its status
and no address, and tried again the next evening.

### In the browser

- **`sites/vova/public/cube-push.js`** — the service worker, a small plain file,
  scope `/cube`, with no `fetch` handler, so it can never serve a stale page. On
  `push` it shows the notification, always, since Safari withdraws permission
  from a site that stays silent, then posts `/shown`. On a click it focuses an
  open cube tab and messages it, upon which that page opens itself anew at
  `/cube#woken`, or opens a tab there. `tsconfig.json` takes the file in, so
  that it is type-checked and linted as the rest is. It is registered with the
  Worker's address in its query, since a static file reads no environment.
- **`/cube#woken`** — read where `#cubon=…` is today. Signed in, the page sends
  `visit`; signed out, the start menu is there to sign in from, and the fragment
  stays until they have.
- **Each visit with push on** repeats `notify`, and subscribes again where the
  server's key has changed (a preview that was reset) or the browser has
  replaced the address.
- **Signing out** sends `notify` with `isWanted: false`, then unsubscribes in
  the browser, so a shared computer does not go on announcing one player's
  creature to the next. If the server is out of reach, unsubscribing alone makes
  the address die, and the next push finds that out. `features/account` cannot
  know of either, so it has a hook, `onLeaving`, for what is to be done while
  the player is still signed in.

### The privacy page

`sites/vova/public/legal/privacy.md`, with its date moved, gains: what is kept
for push (an address the browser gives, tied to the player, and whether they
were told), that the browser's maker passes the push on and learns only that one
came, and how it ends. "Who else sees it", "In your browser" and "Deleting it"
each get their line.

## Where the code goes

- **`src/cube/entities/world/wall`** — `nights.ts`, moved with its test.
- **`src/cube/shared/backend-protocol/waking.ts`** — the schemas above, spread
  into `world.ts`.
- **`src/cube/features/link`** — `told.woken`, `told.pushKey`; `world.visit`,
  `world.wokenTold`. `model/world.ts` is at 352 lines and has room.
- **`src/cube/pages/cube/play/waking/`** — a new sub-slice: when a line is due
  (a pure function of the list and the clock), its hook, the toast, and the card
  that offers a push.
- **`src/cube/features/push/`** — a new slice: whether there is a push to offer,
  turning it on, keeping it on and turning it off. Out of the page because
  signing out, which is the session's, turns it off too.
- **`src/cube/pages/cube/start/`** — the fragment, beside `cubon-link.ts`, and
  `useTrip`, asking the world for a way somewhere, which redeeming a cubon asks
  by as well.
- **`src/cube/shared/ui/`** — `Question`, the frame the consent and the card are
  both set in, and `useEachSecond`, which `/cube/creatures` already looked by.
- **`src/cube-backend/shared/web-push/`** — the key, the signed header, the
  allowed hosts, one `post`. About 120 lines over WebCrypto, which the Worker
  already uses for sessions; no library.
- **`src/cube-backend/entities/ledger`** — `woken.ts` and `notified.ts` beside
  `taken.ts`; the migration from `pnpm db:cube:codegen`.
- **`src/cube-backend/features/orders/waking/`** — the three orders, and which
  pushes are due at an instant.
- **`src/cube-backend/app`** — `live-cube.ts` hands the world a `push`, called
  after the transaction has held; `answer.ts` gains the `/shown` route.

**Two files are at the 400-line limit**: `widgets/world/model/world.ts` (399)
and `play/canvas/ui/cube-canvas.tsx` (397). The welcome moves out of the first
into `welcoming.ts` ahead of the feature, and the lines over the walk out of the
second, each in a `refactor:` commit of its own.

## Order of work

1. `refactor:` the night helpers down, the welcome and the walk's lines out.
2. Tables, `comesAlive`, `forgets`; `welcome.woken`, `woke`, `visit`.
3. The line and the toast: **a** and its half of **c** work here, with no push.
4. `web-push`, `notify`, the alarm, `/shown`.
5. The service worker, the card, `#woken`: **b** and the rest of **c**.
6. The privacy page; a line in `features/creatures/RUNBOOK.md`, that merging a
   creature tells its maker.
7. `/polish`, `/pr`, and a preview slot for the operator to try.

It stays one PR: half of it would tell players in a way the other half changes.

## Tests and how it gets looked at

- **Pure functions**: when a line is due (asleep, stirring, out, out but nearly
  back, a creature this build lacks); whether to offer push; the fragment; the
  allowed hosts, with lookalikes (`fcm.googleapis.com.evil.example`).
- **The world, over its test kit**: a row for a player's drawing as it comes
  alive, none for nobody's and none for one alive before; told once; push
  replacing the line; repeat and expiry; 14 days; the 30 minutes; two creatures
  of one player; 410; the free trip, once; `forget` leaving nothing.
- **Permission**: `visit` and `woke` on somebody else's creature do nothing;
  `/shown` with an unknown address changes nothing and says nothing.
- **The signature**: verified with the public half, `aud` and `exp` checked. The
  push services are mocked at `fetch`.
- **`pnpm rehearse:waking`** — headless Chromium against a local Worker, told
  whose a creature is: the line, the trip, the toast; a push handed to the
  browser over its debugging protocol, with the cube open; the link one opens it
  by, signed out and in. `rehearse:drawing` has the card after the pinning.
- **By hand, on a preview slot**: a real push on desktop Chrome and on Safari.
  Only that proves the push services take what we send.

## DRY notes

- **Shared by moving**: `nightsFrom` / `stateOf`. Three readers (the timetable,
  the page's line, the server's alarm) that must agree to the second.
- **Shared by extracting**: the line with a button in it. `CubonLine` has its
  own words wired in; its frame, timing and press become one component both
  lines and the toast are made of.
- **Shared by extracting**: the question over the walk. `PinConsent` builds its
  own `<dialog>` — modal, focus on the safe answer, keys kept from the walk
  under it, two buttons. The push card needs exactly that, so the frame comes
  out of it and both supply their words.
- **Reused as is**: `carry`, `waived` and `stallIn` from redeeming a cubon;
  `inStall` and `goOn` on the page; `base64url`; the alarm; `tell`.
- **Alike and kept apart**: `signed` in `shared/crypto` and the push header.
  Both are a signed list of claims, but that one is our own format under a
  shared secret, and this one a JWT under a key pair, in the form the push
  services dictate.
- **Alike and kept apart**: `taken` and `woken`, each a list a player has yet to
  hear. They share a shape of three short queries, but one is keyed by a cubon
  and changes hands, the other by a creature and holds delivery state. One table
  for both would be columns null half the time.
- **Repeated once, knowingly**: the push's words sit in `cube-push.js`, not
  `en.json`, since a static file cannot import. A comment there says so.
