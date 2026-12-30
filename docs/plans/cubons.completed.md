# Cubons

A cubon is a gift good for one pinned drawing. The operator grants cubons with a
GitHub Action; whoever holds one redeems it, or passes it on by a link. Pinning
also gets cheaper: 499 cubles on the deep floors instead of 999.

The branch sits on `claude/creatures-roam-xqpryp`, whose restroom finder and CC0
consent screen it reuses.

## Rules

- **Granting.** The Action takes a recipient (a public ID or the name a player
  is shown by), a count and a world. It refuses a name two players share. A
  cubon's ID comes from the workflow run and its index, so a re-run grants
  nothing twice. It never prints a claim link: its logs are public.
- **Holding.** A cubon sits in the inventory. A toast announces it, by click or
  by key, and shows it in the hands with **Redeem** and **Share**.
- **Sharing.** Share copies a claim link. The giver keeps the cubon until
  somebody else takes it, and opening one's own link does nothing. Told that it
  is taken, they can go to the room it is in, as to any address.
- **Claiming.** Signed in, the cubon moves to the claimer where they stand.
  Signed out, the visitor stands in the cubon's stall and signing in is the
  claim. A dead link says so before anybody signs in. A link gives nothing to a
  player who already holds a cubon or an unpinned magic sheet.
- **Redeeming.** The cubon becomes a magic sheet with eight pens of its own, and
  the player is taken to the cubon's restroom. That one trip's tax is waived and
  keeps its way back. One unpinned magic sheet per player.
- **Pinning the magic sheet.** Free, in any restroom from floor 10 down, with
  its own pens only. The pens go with it.

## Parts, in order

1. **Price.** `BASES.drawing` to 500, which `charming` makes 499.
2. **Protocol.** Optional fields only, so that pages open during a deploy go on
   reading the ledger: `cubons` on the `player` entry, `cubon` on a sheet in
   `hauntedSheets`, `isWaived` on `OWED`. New commands `redeem`, `share`,
   `claim` and `follow`, with their denials.
3. **Rolls.** From a cubon's ID: its restroom and its eight inks, spread around
   the colour wheel with one always dark. Shared by the server and the page.
4. **Server.** Orders in a file of their own; granting as a signed request
   beside `tending`; a route that says whether a link still works.
5. **Action.** `pnpm grant:cubon` and `.github/workflows/cube-cubon.yml`.
6. **Page.** Purse, inventory tab, toast, the cubon in the hands, the sheet's
   own pens in the jotter, the waived tag, the start from a link, copy.
7. **Looking.** A rehearsal that plays grant, share, claim, redeem and pin
   against the local Worker, with frames to look at.

## What holds it together

- **A link's secret is an HMAC** under the server's secret, over its giver, the
  cubon's ID and how many times it has been passed on. The ledger publishes all
  three, and none gives the seal away. The giver has to hold the cubon still,
  and is the only one whom the server tells where it went. Counting the passes
  kills an old link even when a cubon comes back to somebody who shared it
  before.
- **A transfer is one commit** that takes the cubon from the giver and gives it
  to the claimer, so two claims at once leave one winner.
- **A waived tax stays a due** like any other, with nothing to levy, so the way
  back and its countdown need no second mechanism. An older due is settled at
  its price before the redeeming one is made.
- **The server decides what is free.** It pins at no charge only a sheet its own
  ledger marks with a cubon, and only with that cubon's inks.

## Tests

Server tests for each rule above, with the refusals: a forged link, a dead one,
one's own, a second cubon by link, a second magic sheet, foreign inks, a
restroom above floor 10, a re-run grant, an ambiguous name. Unit tests for the
rolls and for the page's pricing of a magic sheet.

## DRY notes

- **Restroom**: #358's `homeOf` is generalised to take the dice path and the
  highest floor, rather than copied.
- **Signing**: `signed` / `claimsIn` and `keyed` as they are. The granting
  script shares its world, secret and posting code with `tend-drawing`.
- **Magic sheet**: an ordinary haunted sheet with one more field, so piles,
  keys, saved strokes, the jotter and pinning all keep working on it.
- **Cubon in the hands**: the machinery that spreads a sheet before the eyes,
  with the cut and the print of a ticket.
- **Kept apart**: granting is not folded into `Tending`, which is bound to a
  drawing and its `seq`. One type for both would have no field in common.
