# The arcade

Every machine's game is found from a number, by the browser that shows it. What
follows holds for all of it, and no checker catches a breach:

- **Nothing authored.** No game, level, sprite, tune or title is drawn or
  written by hand; each is a procedure of the machine's number. What a procedure
  chooses among — laws, nouns, body plans, waveforms — is vocabulary, and lives
  in a `config/`. The known games in `kin/` are only measured against: no
  machine holds one.
- **The same number gives the same game, to the bit, in every browser.** A
  verdict of the critic decides which game a machine holds, so one last-digit
  difference is a different game. A simulation uses `+ - * /`, `Math.sqrt`,
  `Math.abs`, `Math.floor` and their like, and integers; never `Math.sin`,
  `exp`, `pow` or `hypot`, whose last digit is the browser's own — headings come
  from `shared/headings`. Drawing and sound may use anything.
- **A design is rolled through `@/dice/shared/roll`**, under named paths, so a
  new gene moves no other. A running game throws the same dice by number (its
  `chanceAt`), and keeps the count in its own state, so a copied world plays on
  alike.
- **A machine's boards are its own; only the luck in motion is a play's.**
  Everything `begin` lays is thrown from the design's `seed`, whatever number
  the play has. A board dealt by the play is one the critic never tried, so its
  "can be won" says nothing of it.
- **All of a running world is in its one buffer.** The critic copies it
  thousands of times a second; anything kept beside it is a bug that shows as a
  planner that cheats or a demo that drifts.
- **The language has a version, `LANGUAGE_VERSION`.** Under one major part an
  old sentence plays as it always did; the minor part grows with the words and
  with what machines come to hold. `version.test.ts` beside it tells which part
  a change to the language or the engine needs. Raising the minor part has every
  browser look for its machines' games again; raising the major part costs
  players the games their recorded scores were won in, unless the old engine is
  kept to play them.
