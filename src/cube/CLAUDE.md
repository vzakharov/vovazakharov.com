# The cube's world

Five rules hold for everything drawn, heard or simulated here, and no checker
catches a breach of any of them:

- **Things will break.** The cube changes under whoever is in it, and what that
  does to them is the game: a change to the world reaches every room at once,
  bought ones included. It is the world that breaks, never the code: a page
  loads every entry the ledger holds, however old. What a change takes from a
  player the game itself explains, in the same words every time: the sign of a
  bought room that is no more hangs where it hung, saying whose it was "until
  things changed". `isLost` is where a change says which rooms it took.
- **Nothing authored.** Every surface is a procedure of place and clock: no
  image is drawn by hand, shipped or stored. A map the GPU computes at run time
  from formulas — a wave field, a sky, the frame's own screen-space targets — is
  that procedure's working, and allowed. The one thing drawn elsewhere is the
  lettering of signs, posters and badges, which a canvas draws because WebGPU
  draws no text, and with it the ID photo on a badge. **A player's own drawing
  is theirs, not ours**: it is kept as the strokes their pens made, never as an
  image, and drawn anew from them on every page. Those of one a creature climbs
  out of are in the code, line for line, as the creature is. The one exception
  is a drawing that is obscene or leads to a real person, by a phone number, an
  address, an email or a social media account, which hangs with other strokes in
  place of theirs, put there by `pnpm tend:drawing`; what is only crude hangs as
  it is.
- **The same thing looks and sounds identical to two players at one point at one
  moment, on any machine.** The world's state is a pure function of place, the
  shared clock — a wave arrives for everyone at once — and the ledger, what
  players have paid to change; nothing depends on when the page opened. How one
  player's eye presents it may carry that player's own earlier frames, as the
  drowsy eye's history does, and who they are: a phone that says a name says
  that of whoever holds the receiver.
- **Every random number is rolled** — `roll` / `rollWith` from
  `@/dice/shared/roll`, under a named path. A shader keeps only per-pixel noise,
  through `@/gpu/shared/shader/hash.wgsl` salted by a rolled value.
- **Interactions come at a price.** Nothing one player does changes the state of
  the world — a footprint, a moved object, a ball kicked across a floor — except
  by purchase: a room, matches, a pen or a sheet of paper taken, a drawing
  pinned, a mannequin set alight for the fine, a score kept on an arcade
  machine. A cubon pays for one drawing in place of cubles; it is a gift, put in
  a player's pocket by `pnpm grant:cubon`. What a player's body does is theirs
  alone (their pose, their hands, what they swallowed); the world is as it was
  for whoever comes next. Whatever is sold is a `Payable` with its base price in
  `entities/world/thing/model/price.ts`, dearer the higher the floor; what costs
  the same on every floor is a tax, on getting somewhere, never on a thing, with
  its rate in the same file, and it stops nobody: whoever is short of it pays
  none. A score is the one thing sold at one price everywhere, `SCORE_PRICE`,
  kept beside its entry since `/cube/arcade` sells it too and holds no floors.

A purchase is an `Entry` of the one ledger
(`shared/backend-protocol/ledger.ts`), held by the server and copied to the
repo; a page is built with the copy, and `overlaid` alone lays over it what the
server tells. A deletion never takes an entry out: it writes `undone` over it,
that the thing is as it was before anybody changed it. A mannequin still out has
only its receipt taken off, its stand being empty until it is back, and a
drawing a creature climbs out of stays, as nobody's. **The ledger is public**,
and a purchase's receipt says who paid, how much and when. A signed-in player's
badge tells whoever sees their body the name `shownId` makes of their public ID,
and with it their entries. What else would tell on a player — where they stand,
a death that waits for them, what a being is up to — stays in the server's own
tables and never becomes an entry; of where they stand, whoever passed a cubon
on last is told, once and only after it is redeemed, the one room it is in.
