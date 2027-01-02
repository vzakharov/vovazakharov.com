# Relay 1: how many creatures the cube can hold, and loading it in pieces

## Standing constraints

None said about what not to touch, run or disclose. His standing preferences are
in `.claude/voice/operators/vzakharov.md`; the two that bear on this thread: a
design discussion stays open for as long as he keeps it going, with no summing
up of "the design" and no "should I write this up?"; and the stop-words.

## The conversation

1. > so imagine cube gets popular, and everyone starts drawing creatures. how
   > many can the codebase handle before it becomes unmanageable? I was thinking
   > setting some huge price as standard but introducing a "discount" that leads
   > to the current price. as we get closer to the "limit", the price gets closer
   > to the exorbitant one (currently we've had two runs of 3 each, last one is
   > still unmerged at #386)

   **Agent**: about 30 as things stand, about 100 with code loaded on demand and
   tests split. Proposed price = 12,000 ÷ places left, and not calling it a
   discount.

2. > 24 is way below what I expected, I was imagining hundreds at least. We could
   > space them in a queue, so that there's e.g. not more than 3 daily, then
   > we'll have (at full load) a thousand in a year. Perhaps going on the cost of
   > building one drops (because we have more and more machinery available). What
   > would be the cost of it? also, games _do_ ship with hundreds of creatures,
   > how do they avoid this becoming a problem?

   **Agent**: other games' creatures are mostly data over shared machinery; what
   a thousand would cost; a price that follows the wait in the queue (500,
   doubling per week of waiting) instead of places left.

3. > the api costs is not what worries me -- at the current api cost/subscription
   > rate I could probably handle 3 every night with no problem, so for me it's
   > about code manageability first and foremost. Download size could be a
   > concern if it becomes say hundreds of megabytes (okay, maybe tens). in the
   > last regard, I wonder if something like partial/lazy loading could be a
   > thing (like react does with pages)

   **Agent**: yes, it can; manageability comes down to creatures not touching
   each other or the shared game, and building and checking one only when it
   changes.

4. > > Build and check a creature only when it, or something it uses, changes.
   >
   > don't we already have this with the "affected" check?

   **Agent**: for tests only, and the shared lists defeat it: adding a creature
   picks 21 of 25 creature test files.

5. > is it possible to make the "affected machinery" react to changes in specific
   > functions, not modules? or would that not make sense?

   **Agent**: possible (bundle each test, compare; ~10 s for 30 tests), but
   owning code by creature gets most of it for free.

6. > i just noticed that we have a common config file store everything (e.g. in
   > #390 the fish's habit changed by editing a common file instead of some
   > belonging to the fish). why is that so, isn't there a way to make it
   > strictly each-creature-owns-its-own-code?

   **Agent**: the server and `/cube/creatures` need the facts and may not import
   the game page. Proposed a folder for each creature: facts and behaviour
   behind two entrances.

7. > > The server and /cube/creatures need to know what hangs where and when it's
   > > out, and our layer rules don't let either of them import from the game
   > > page, where the behaviour lives
   >
   > isn't there some usual trick for that when a page "declares" itself to
   > others? like it imports some function that, when called by said module,
   > appends some weak map or weak set or somethign? maybe i'm talking nonsense,
   > don't let my words steer you too much

   **Agent**: that is self-registration; against it, because something still has
   to import every creature, and the list then depends on load order. A list
   generated from the folders instead.

8. > how much of download size we're talking about for a 100/1000 creatures?

   **Agent**: about 22 KB each: ~3 MB in all at 100, ~22 MB at 1,000.

9. > how can lazy loading even work, under the hood, it's not like it's a react
   > app with pages to prefetch etc.?

   **Agent**: `import()` is the browser's own; the bundler splits files at it.

10. > > unpacked, that's about 52 MB of code for a phone to deal with before the
    > > first room appears
    >
    > phones can barely handle the game anyway so let's keep the "but phone"
    > argument aside for now

    **Agent**: dropped it.

11. > but say the fish has "flowing in water", and imagine we have some other
    > mechanism for that; we can lazily preload fish, but we'd still need
    > "flowing in water" loaded always?

    **Agent**: what several share gets its own file, loaded with whichever comes
    first; checked with a real split.

12. > and does lazy loading happen synchronously in the browser? what would even
    > happen if a player makes it to a fish before the promise to load fish code
    > resolves?

    **Agent**: never synchronously; the page goes on, and the creature is simply
    not out until its code comes. On foot that should be rare.

13. > > On foot, it should be rare
    >
    > even if it's not, I love the idea of fish (or water) suddenly appearing
    > where you stand. what are some other candidates for lazy loadings? I
    > imagine other floors, mannequins, revenants, etc.?

    **Agent**: sizes: arcade, floors' looks, outdoors worth it; mannequins and
    revenants 4–5 KB.

14. > > If the code still hasn't come by then, the game should treat that creature
    > > as not out at all
    >
    > frankly this breaks my mind. like, ok, our creatures are non-interactive,
    > but what about interactive stuff? how does the game know to draw the
    > _absence_ of some game mechanic? weirdly exciting

    **Agent**: by one list of who and what is there that everything asks; an
    absent thing makes no offer.

15. > > the absence has to be believable
    >
    > not necessarily. cue "pardon the inconvenience" from #383

    **Agent**: agreed; proposed that Cubeworks apologises when the player is
    refused something and says nothing when they are about to be surprised.

16. > > on 3 of the 66 floor types
    >
    > i believe they are scattered across others too? but in either case we can
    > show static, or whatever the usual pre-start screen is (eg currently we're
    > showing various loading info)

    **Agent**: he was right about the strays. Static while the code downloads,
    then today's self-test, then the game, asked for when a cabinet is seen.
    Also floated, as a joke, a revenant that turns up unloaded. (verbatim in
    Last agent turn)

17. > well for 5 kb not worth it probably, but for the other three & creatures
    > let's do it

    **Agent**: routed through `/task` as his first ask for a change; wrote the
    plan, opened its draft PR and stopped for his look.

18. > what about #383? I'm imagining it weighs a ton

    **Agent**: about 41 KB compressed on the game, little of which could load
    later; its `/cube/metro` page is the heavy bit, some 400 KB to show one
    station.

19. > is there a way to have some test (or script) that judges, for every future
    > pr, if the stuff it adds increases the download size too much, and suggests
    > using dynamic imports (overridable)?

    **Agent**: yes: bundle the game before and after, speak up over 20 KB, name
    the import most of it hangs on, let a line in the code override it. Four of
    the last 38 merges made 84% of the growth. He has not asked for it to be
    built, and it is not in the plan.

20. > actually let's have just turned-off cabinet instead of static, then coming
    > into life from blank screen via a "bwoop" circle/line appearing in the
    > middle, you know what I mean? i think this will be wonderfully eerie

    **Agent**: rewrote the plan to it.

21. > then let's start implementing

    **Agent**: flipped the plan, filed the issues and built slice 1.

22. > let's have the turn-on dots a bit procedurally random so it doesn't all look
    > the same

    **Agent**: every tube now wakes in a way rolled from its cabinet's number.
    (verbatim in Last agent turn)

## Intent

Hundreds of creatures at least, about a thousand a year at three a day, with
code he can manage; that comes first, download size second, API cost not at all.
Phones are out of the argument. He wants the arcade, floors' looks, the outdoors
and the creatures loaded when wanted, and mannequins and revenants left alone.
This branch is the first of the four slices, the arcade.

## Decisions

- **Each creature owns its code**, which he asked for; the shape (folder, facts
  and behaviour behind two entrances, generated list) is the agent's, not
  objected to. It beat self-registration and a shared config file.
- **A creature that pops into being where you stand is wanted**: no hiding it
  and no "while you look the other way".
- **An absence may be owned up to**, in Cubeworks' words, his idea.
- **Cabinets are switched off while loading**, then come on by a dot and a line,
  each in a way of its own: his idea, in place of static, which was his too.
- **Four slices, arcade first**, the agent's; his go-ahead covers it. Creatures
  first was the alternative, being what he cares about most, but
  vzakharov/vovazakharov.com#390 edits that code, and the arcade brings the
  loading, the check and the kept scripts that slice 3 needs.
- **The agent's own, told to him in the reply**: one number in the lens's
  uniforms darkens the far cabinets, and only the 16 nearest have the glass that
  opens from a dot; all stay off until the code is here and one is seen within
  8 m through no wall; earlier deploys' scripts are kept three days from the
  first deploy that lacks them, not from when they were made.
- **Not answered by him**: the price by queue wait, not calling it a discount,
  creatures going live after automatic checks alone, and whether a lone cabinet
  should go dark again whenever nobody is near.

## Errors and dead ends

- The agent said cabinets stand on 3 of 66 floors; strays (`STRAYS` in
  `src/cube/features/decor/room/model/cabinets.ts`) are on most.
- "The absence has to be believable" and "but phones" were both turned down.
- Zod looked like 147 KB of the page in a bundle made outside Next; the live
  page does not have it.
- A tube's sound asked the dice for a number they refuse, which kept every
  cabinet dark with the sound on. All checks were green; playing the built site
  showed it. `tubes-heard.test.ts` now has a room of them heard.
- Software rendering takes some 30 s a picture here; `pnpm on:gpu arcade:cube`
  takes 8 minutes in all.

## State

- Branch `claude/creature-limit-pricing-qi75s8`, level with `main` at 5b99f5537.
  Draft PR https://github.com/vzakharov/vovazakharov.com/pull/392, filled in,
  with a squash proposal. **Slice 1 is built and polished**; its plan is
  `docs/plans/creature-limit-pricing.completed.md`.
- Issues: #393 the parent, #394 this slice, #395 to #397 the later ones, each a
  PR of its own.
- `/five-percent` left one proposal on the PR: cabinets coming on floor by
  floor. It waits for his answer.
- Before a merge: vet, `main` merged in, and the rehearsals, all 11 of which are
  affected.
- His session session_01DaohkDw1SV2PNSnq6nGoBw says it runs a merge queue for
  him: on "merge" or "finalize", message it with the PR's number, what is
  verified and which rehearsals it needs, and hold the merge of `main`, those
  rehearsals and the merge until it gives the slot. His own word wins over it.
- Nothing else is running: no PR subscription, no scheduled check-in, no
  artifact watched.

## Pointers

Measured here and nowhere in the tree:

- Script sizes, compressed: the live cube page 1,073 KB; a creature 22 KB on
  average (behaviour and cry 18.9, facts 3.6); the arcade's machines 128 KB and
  another 26 KB held in by `PAD` and `LANGUAGE_VERSION`; floors' looks ~110 KB;
  outdoors ~60 KB; mannequins and revenants 4–5 KB.
- Running a creature's file in Chromium held the page up 0.5 to 17 ms.
- Per frame, a creature in view takes 0.8 to 6.5 ms and a far one 0.02 to 0.05;
  a third are out at any time.
- Tests: about 50 s a creature; `cast.test.ts` 78 s for six.
- API cost at list prices: about $83 a creature.

In the tree:

- `src/cube/pages/cube/cast/model/cast.ts`: `abroad`, the one list of who is
  out.
- `src/cube/features/creatures/config/habits.ts` and `model/made.ts`: what the
  creatures share today.
- `src/cube/pages/cube/arcade/hall/ui/arcade.ts`: all that uses the arcade's
  machines, with `map/ui/still-held.ts`.
- `src/cube/entities/world/thing/model/price.ts` and
  `docs/drawn-creatures/plan.md`: for the price and for retiring creatures.

The way back to this session's transcript:
https://claude.ai/code/session_01DaohkFQ8NcWssRqGy1Bpib

## Next step

Wait for the operator: the PR awaits his look, and he has been asked whether
cabinets should come on floor by floor. On a yes, give `powerOver` a spark for
each floor.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
You're right, and I was wrong: I only counted the floors that are furnished with them. Everywhere else, a stray cabinet stands in about 1 room in 40, except on floor 1 and in restrooms.

That changes what we'd gain. With my "load what's three rooms away" rule, there'd be a stray within reach about 70% of the time, so nearly everyone would download the arcade soon after they start walking. It would make the start lighter by about 140 KB, but it would rarely save the download itself.

**Your screen idea fixes most of that.** If the screen covers the wait, there's no need to load ahead: the game can start loading when you actually see the cabinet. It also beats my note from Cubeworks, because a machine starting up explains itself.

Most of it exists already. While a machine is finding its game, it shows garbage letters, then a test grid, then a self-test of its parts with a progress bar. If it fails, it says "OUT OF ORDER". So the order could be:

1. **Static** while the arcade's code downloads.
2. **The self-test we have now** while the machine finds its game.
3. **The game.**

Static has to come first because the self-test is drawn by the arcade's own code, which is the very thing we'd be waiting for. Static is only noise, so it takes almost no code and can always be there. It also suits an old screen warming up: most players would never guess that the first step is a download and the second isn't.

If the download fails, the machine could just stay on static. In this building, nobody would think to report it.
```
