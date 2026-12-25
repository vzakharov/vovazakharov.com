# Relay 1: the cube's arcade

Kept current while the lead is still running, so that the branch alone can
restart the run. The lead has not stopped.

## Standing constraints

- "Never merge to `main`; a preview slot is enough." "No outside services." "A
  remark is not an order."
- "when building the board don't generate the artifact itself, as two sessions
  are working in parallel, you'll be stepping on each other's toes" — nobody
  here publishes a board; frames are only committed.
- No pull request until he asks or the skill's end calls for the one the lead
  opens with `/pr`; no GitHub comments unless he asks.
- His email address and name go into no request to an outside service.
- Never a lint suppression without his word; never a test skipped to get green;
  stop only programs that this session started.
- Previews go to slot 2, whose Worker and world are its own; slot 1 is other
  sessions'.
- On a preview built from `main`'s account code, "Delete my data" deletes the
  player's real key from Drive, since previews and production share one app
  folder (`src/cube/features/account/model/drive.ts`, `dropKey`).

## The conversation

Vova Zakharov, @vzakharov; chat in English, greeted already, irony welcome.

1. `/carte-blanche`: "a crazy one: fully procedurally generated 80s-style games
   on arcade machines across the cube, no game like another. I want to test the
   limits of how far one can go in regards of procedural game generation, where
   on one end of the scale we have "look it's pacman but in different colours and
   shapes", and to the right are entirely new games, with their own goals,
   mechanics, presentation, logic, etc. / surprise me!:)" — five questions were
   put with defaults; none was answered, so the defaults stood.
2. "any good bits to share in-between?" — frames were sent.
3. "you didn't ask a single question btw :)" — the questions had been in text he
   never saw.
4. "as your turn never ended, the harness is only giving me summaries, and it
   never reported the questions verbatim. perhaps makes sense to also make that
   clarification in the carte-blanche skill itself" — done in the skill: what he
   must read is the last message of a turn.
5. "(side question, we're using rolledWith for any randomized stuff throughout,
   right?)" and "why? can't we have the primitives it uses use our deterministic
   mechanics? or am I misunderstanding smth?" — the running game's own generator
   was replaced by the same dice.
6. "btw you never stopped to tell me your idea on how you went with it, and what
   "how far you can take" entailed in that case. in parallel, I started wondering
   if every 80s game (ok maybe the top N ones) can be represented via a single
   procedural language, so basically that _some_ combination gives you said game
   (not pixel-perfect of course, but the overall look, feel and idea)" — 26 known
   games were written in the language.
7. "if you can share these "games" as an artifact where I can paste the
   "sentence" to play, that'd be rad" — the artifact "Say a game".
8. "btw; assuming language is a large part of what those games were, to avoid the
   need to implement an llm lol, we can go for some made-up script/languge -- so
   that while it all _looks_ true, there's really no meaning to whatever's
   written (think playing a game in an unknown script/language)", then "ngl I
   like the english being there", "how did you come up with them", and later "the
   english works perfectly, I don't think we need my "non-existing language"
   idea, apart from mangling the script on lower levels (provided there are
   arcades there at all, we're _not_ talking about the arcades floor itself)" —
   made-up languages were built and taken out; lower floors mangle the letters.
9. "man that's so awesome. can you make it into its own minigame that can be
   played regardless of the cube?" — `/arcade`.
10. "might be my own hardware playing tricks, but I don't hear sounds though",
    "the sound is there", "it jsut doesn't play in "watch the expert" mode" —
    fixed.
11. "also, unwinnable games are part of the story. ideally of course we want a
    healthy ratio of them to be playable, but "finding a game that's actually
    playable" would be a dopamine kick in itself, I imagine. / which one is the
    arcades floor btw, how many arcades will we have across it?" — three in
    five can be won on floor 10 (62% of 209 counted), fewer deeper; the machine does not say.
12. "btw, among the known games, is there the following (fond memories, not sure
    they were from arcades actually, I know them from DOS): digger, alley cat,
    arcade volleyball, livingstone / and.. there's no tetris among them :)", "you
    sure? can't it be expressed idiomatically as smth like if you do this stuff
    rebuilds like this (i'm thinking out loud, but you might find an idiomatic
    way better)", "might also make sense to generalize "falling", as in introduce
    something that "falling" is a subset off" — `drop`, `row`, `outplay`, `bags`,
    `then` and doors are in; the slope is next.
13. "btw, how much is the variety (or whatever the right term is) of the games?
    like we can have a million games (I don't think you answered how many there
    will be in total btw?), but will these be actually different, or like those
    "1000 in 1" cartridges?", "what about the overall possible (combinatorial)
    quantity given the language?" — counted; the tables are in
    `steering-language.md`.
14. "let's make floor 10 slightly less artifact-y as it'll be the key place where
    people play games. not remove the glitchiness completely, but scale it down a
    bit", then "I think we can try this mechanics: the outer view stays more or
    less the same (maybe just a tad subtler), but as you start playing the outer
    layer all but fades (not on-off though, there should be a transition)
    immersion and stuff, as if you "stop noticing" it" — with the cube session.
15. "when building the board don't generate the artifact itself, as two sessions
    are working in parallel, you'll be stepping on each other's toes" — § 1.
16. "but what about "nestings"? first, they can be virtually unlimited (we can
    have nestings within nestings), second even with a fixed number I guess we
    can quickly reach a 10e37 (or more)?", "on the other hand -- "finding an
    exact twin" could be an achievement in itself", "how so? can't we rollWith
    for each subsequent word/token (parentheses included), thus resulting in
    mathematically unlimited number of possibilities?", "that's cool; later on we
    will have an actual "achievements" mechanism that will detect such things on
    its own" — doors nest to any depth, dice are as long as the address, twins
    stand by a rule he was told exists and not told; no achievement is built.
17. "does the one at /arcade (looking majestic btw) have in-game instruction
    sections?" — a card before each game, built since.
18. "also: how various game titles are, and how are they constructed?" —
    answered with counts.
19. On a volleyball link that showed him machine No. 1: "hm, not sure it worked?"
    — his browser had the build before; links that cannot be read now say so.
20. "wow, I opened pong at #7 and it's pong in spherical coordinates --
    definitely feels like a different game than other "dice" so there' sit. /
    where are we with the nestings discussion now?" and "i don't want to overdo
    or underdo, ykwim?" — an act and all behind its doors takes the expert four
    minutes at most; a lost life costs one door.
21. "re. high scores (implement after the first preview is live): playing is
    free, but recording your score costs say 9 cubles / also: only one person can
    play at the same time (until we implement 2-player games -- we have none now
    do we?) / also: when one person plays, will another player see their actual
    game being played?" — none has two players; a bystander sees the demo today;
    a seat, watching and recorded scores are being built.
22. "the arcade live on preview along with in-game arcades, not just the
    minigame?", "give me a link to some place on floor 10 pls", "no, not a
    cheated_to", "come on man give me a link i'm thirsty!:)" — given
    `/cube#igE1XjtmmFlw4L1qE0c` on slot 2 and two more; `tmp/places.ts` made them
    (`encodeAddress` with `hatch: null, fell: 1`, as the finder does).
23. With a screenshot of a figure before a machine: "uhm... is it you i'm seeing?
    :)" — it was: the lead's test browser at the same link. He was told that a new
    build with a fuller floor 10 is on its way, that machines change their games
    as the language grows, and that one publish broke sign-in on slot 1 for a few
    minutes. (verbatim in Last agent turn)
24. "man that's so awesome. I feel like I'm getting short lags every time an
    arcade is loaded -- are they not doing it in a worker?" — the tune, the
    pictures and the calls are made in workers now; he was told of two small
    hitches left, at a first key and at a play's first board.
25. "I'm guessing (hoping) floor 10 would be quite popular, so let's recalibrate
    room prices so that new arrivees can't buy a floor there at just 99. we had
    an artifact for it but for some reason I can't seem to be able to open it rn"
    — read as an order and built at 999, then: "sorry, I had to say it was just a
    question. your suggestion is too much. let me play around and come back to
    you" and "don't reset the artifact, let me play around". Prices are as they
    were; the dials page is his until he is done.
26. "how many rooms are on floor 9?", "how many exactly?" — 65,536, of which
    13,451 can be bought at the start; floor 10 has 262,144 and about 54,000.
27. "how big of a deal would it be to introduce 2-player games? if too big, we
    can postpone this post-merge-to-main / also: the player's "hands" should be
    on the buttons as we play", then "let's not do multiplayer for now" — the
    hands are built; nothing is built for two.
28. "side question: how is music generated? sounds nice (sometimes lol)" —
    explained; then nearly one machine in four was found to have no tune and one
    in five its chords over it, and both were mended. He may name machines that
    sound bad.
29. "does our "language" support racing-like games?", "how big is it to fit
    here?", "this sounds as if we're hardcoding it instead of generalizing
    (remember "falling" as something that "falling" is a subset of)?", "isn't
    this how we came up with pong-like games already?", "and yes let's build
    racing" — built as five general laws: boards larger than the glass, grip,
    rivals who play the player's own aim, an order gone round again, and a road.
    A race is one sentence of them.
30. On recorded scores that vanish: "old games become new games -- this isn't a
    problem per se […]; old games become unplayable due to language changes --
    this needs to be solved by versioning" — every score keeps the language's
    version, `1.1` now. A computer in one's room that loads any game with a
    recorded score is his idea for later.
31. On invented names: "no; there should be no highscores in the beginning at
    all" and "the name is always the actual (dahnencoded) name of the player" —
    done.
32. "the time itself is not a problem", "oh wow. is the critic deterministic? how
    does it even manage to tell whether the game is "broken"?", "what we might
    want to do is start calculating whenever the browser finds an arcade in the
    player's vicinity", "nearest first and no two at the same time -- we don't
    want to overload the CPU that much" — done; found games are kept in the
    browser.
33. "can we use the same cloudflare machinery on arcade/ as we do in the game, in
    a DRY way?" — done: `/arcade` has the cube's sign-in, purse and recorded
    scores, by the slices the cube itself uses.
34. "hm, the transition from game to inner game is not superb; it shows
    instructions for the new game, which makes it feel as if you're lost; and
    there's no animation to show "going inside a new game"", "can maybe the
    original instructions show the full nesting?" — done: the glass zooms into
    the thing entered, a short reminder stands in for the card, and the first
    card tells of every game behind the doors.
35. "are highscores up? i raced […] again and again but never got to anything
    resembling high score logging" — the question came only after the last life.
    Now a lost life says how many are left, getting up asks about the score
    first, and a press of the button passes the game over.

## Intent

Games found, not designed, as far towards the never seen as can be, on machines
in the cube and on a page of their own, that he can play, share and stumble on.
He judges by playing. Ruled out: made-up languages, an achievement or a hint for
twins, a play that costs money.

## Decisions

In the plan and the two steering files beside this one. Terms: a **sentence** is
a game's genome as text; **strangeness** its distance from the known games,
0 to 1; an **act** one game of several in a row (`then`); a **door** a thing
wanted that has a game behind it (`enter`); the **critic** or **expert** the
planner that plays each candidate; **heat** how much harder than thrown.

## Errors and dead ends

- What he was told mid-turn reached him as a summary. End the turn on it, with
  something running that wakes the session.
- "It's on the preview" only after the deployed page was opened there; a browser
  may keep a page for ten minutes.
- `?cheated_to=` is not a link to him; an address in the fragment is.
- The cube on a live site is slow in this container's software renderer: a
  screenshot times out, the text of the page does not.
- A PreToolUse hook refuses `cat`, `sed`, heredocs on files; `BATCH_EDIT=1`
  before the command, or the file tools.

## State

- Branch `claude/cube-arcade-5e0u2h`; draft PR
  [#331](https://github.com/vzakharov/vovazakharov.com/pull/331); plan
  `docs/plans/cube-arcade.in-progress.md`, whose Team and State sections name the
  children by branch.
- No child runs; every branch is merged.
- Preview: slot 2, https://preview2.vovazakharov.com, with a Worker and a world
  of its own, published from this branch's head at every milestone: the runs of
  `preview.yml` say which commit it holds.
- The price dials https://claude.ai/artifact/7Z3vAsVTvU6YP7L8MAEFFd are in his
  hands: nobody publishes over them.
- Artifact "Say a game", private to him:
  https://claude.ai/artifact/4uo8jrTn1f3k2HVSCLYahQ

## Pointers

- `src/arcade/CLAUDE.md` — what no checker catches.
- `src/arcade/entities/game` — language, engine, critic, slot;
  `src/arcade/widgets/machine` — a machine; `src/arcade/pages/arcade` — the page;
  `src/cube/pages/cube/ui/arcade.ts` and `arcade-seat.ts` — machines in rooms.
- Transcript: https://claude.ai/code/session_016Z4TKpR9mvcKPmmVM1zrPE

## Next step

Put to him: what `sites/vova/public/legal/privacy.md` is to say of recorded
scores, and whether a table may be opened for any sentence somebody typed. Left
of his own asks: the price curve, when he names one.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Guilty as charged. :) I was testing the same link before I'd trust it, so my browser stood at that machine from about 08:42 to 08:44 UTC, and your screenshot is from 08:43. At some point I even sat down to play, so the link and the E key both work on the live site. You weren't being haunted, just quality-assured.

You also caught the exact gap you asked about: I was at that machine, and its glass still showed you its own screens rather than what I was doing. That's the part being built now.

Another build is on its way to the same preview, with two changes you'll notice:

- **A fuller floor 10:** about four machines per room instead of two, some standing back to back in the middle.
- **Falling bags in the dice:** a new hazard joined the vocabulary, so many machines will hold a different game after the update. If you're enjoying one, finish it before you reload. This will keep happening while the language grows and stop once it's final.

**One slip of mine:** both preview addresses share one backend, and my 08:33 publish replaced the one your Drive session had up on the other address, so Google sign-in there was probably broken for a few minutes. That session published again right after, so its version should be back, and my previews now leave the backend alone.
```
