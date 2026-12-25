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
  new gene moves no other. A running game throws the same dice by number
  (`shared/chance`), and keeps the count in its own state, so a copied world
  plays on alike.
- **All of a running world is in its one buffer.** The critic copies it
  thousands of times a second; anything kept beside it is a bug that shows as a
  planner that cheats or a demo that drifts.
