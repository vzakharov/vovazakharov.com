# Other players see a lit match, and the rehearsal sees the mannequin

## What is wrong

- **A lit match is its holder's secret.** A revenant backs off from a player
  whose match burns, and the server goes by the moment that match was struck. It
  tells no other page, so whoever looks on sees a revenant retreat from somebody
  standing there with empty hands.
- **The `cube` rehearsal's second player looks the wrong way.** They stand in
  `watches`, the room before the last of the walk, and face its far corner,
  while the mannequin and the player it hunts are in `stands`, the last. In run
  53286140249 the mannequin was in `stands` in all three shots: at (0.30, 0.90)
  standing by, (0.30, 0.89) lunging, (0.37, 0.74) after the kill. The two rooms
  meet at an opening with no door in it, so it can be seen from `watches`.

## The rehearsal

`other.standAt(eyeToward(watches, stands, 0.3))`: behind the middle of
`watches`, looking into `stands`, the same helper the hunted player is placed
with, turned round. `walkFrom` goes through doors as well as openings, so an
assertion before it, `inSightOf(watches, 1)` holding `stands`, fails the
rehearsal where the two rooms ever come to have a door between them.

## The lit match

1. **The protocol.** A body carries `struck` beside `badge`: when the match in
   its player's hand was struck, in milliseconds since the epoch. Both are what
   a body has on it, so they become one type, `Worn`, which `bodySchema`
   extends.
2. **The server.** An accepted `strike` also tells the striker's own body, with
   the same instant the revenants go by. It goes to those who see the body and
   to whoever comes to see it later, as a badge does, and not to those who only
   hear steps through a slab. Nothing takes it off: a page knows by the clock
   that the match has burnt out. No page sends anything new.
3. **The page.** `Track` and `bodyOn` carry `struck` wherever they carry
   `badge`.
4. **The body.** While the match burns, a player's right arm is up and off to
   its side, the match pinched and its flame on it. Held before the face, where
   the holder sees their own hand, it was lost against the head from across a
   room. The arm comes up as it catches and goes down once it is out.
   `firelightOf` gives the match's light, as strong on a wall as the holder sees
   it. A room is lit by one fire at a time, the one that reaches it the most,
   and which one that is goes by its strength without its flicker, so the light
   does not jump between two players who each hold a match. The flame's papers
   are turned four ways, so it is one from every side. Hands are left off a body
   seen from afar, but not off one that holds a match. Another player's looks
   become a sub-slice, `other-player`, which `being` builds on: with the match
   in it, `masd:clusters` counts it a module.

A match thrown away while it still burns goes on being feared for the rest of
its ten seconds, because the server is never told of the throw. Others go on
seeing it in the hand for as long: what they see is what the revenants see.

## DRY notes

**Moved down, for both to use.** A player's own hands and other players' bodies
are two features on one layer and may not import each other, so what they share
goes to `entities/world`, beside the match and the hand already there:

- `features/player/hands/match/model/flame.ts` whole, as `thing`'s `match-fire`:
  the flame's cuts, its papers, sparks and smoke, and `flameOf`, which answers
  where a match's flame is, how high and how bright, for a match in either hand
  or thrown.
- `Burnt` and `burntAt`, out of `features/player/body/model/match.ts`: how far
  down a match is so many seconds after it caught.
- The axes of a gaze, `Gaze`, out of `View`, which the papers of a flame face.
- The pinch, out of `hands/hold/model/pinch.ts`: how the hand closes, where its
  pads meet, which way a pinched thing runs, and `MATCH_GRIP`. How the viewer's
  own arm comes to a thing stays in `hold`, as `coming.ts`.

**Reused as it is.** `matchQuads`, `burningAt` and the path a badge takes from
server to body.

**Extended rather than repeated.** `mixed`, which eases a being's arm from one
hold to another, moves from `being.ts` to `figure` and takes the elbow along, so
a player's arm is raised by it too. `armsHand` gets a second hold, pinching, and
`armsPinch` says where a hand so held has its thing.

**Left apart.**

- `fire.ts`'s burning-body flames: a different fire, rolled per body and seen
  from every side. A match's flame has to be the one its holder sees.
- The page's own match (`InHand`) and another's (`struck`): one is a state the
  hands go through frame by frame, the other an instant told by the server. Only
  what a burning match looks like at an age is common to them, and that is what
  moves.
- The holder's `handLight` and another's `Firelight`: the shader has two laws,
  for a light beside the eye and for one across a room.

## Checked by

- Tests: the server tells who sees the body and not who hears it, and whoever
  comes later; a denied strike tells nobody; `Track` keeps it; the body shows a
  flame for ten seconds and no longer, clear of the head and the trunk, and
  lights; of two fires that flicker, the same one keeps lighting the room.
- `pnpm beings:cube` gets frames of a player with a lit match, near and across a
  room, lit and dark.
- `cube` and `refuge` rehearsals on GitHub's runners, and the rest of what
  `pnpm rehearsals:affected` names, every shot looked at. `refuge` already
  shoots a revenant backing off as another player sees it.
