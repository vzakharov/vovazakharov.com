# Relay 1: a metro train network on floor 20

## 1. Standing constraints

- The cube's rules in `src/cube/CLAUDE.md` bind anything built here. The ones a metro meets first: nothing authored (every surface a procedure of place and clock); the same for two players at one moment on any machine; every random number rolled; nothing one player does changes the world except by purchase, and what costs the same on every floor is a tax "on getting somewhere, never on a thing".
- No pull request unless Vova asks for one. A merge is a deploy and needs Vova's own word.
- Other work on `main` is ordered by another session of Vova's, "Lead" (link in Pointers). This branch is not in its queue.

## 2. The conversation

Only the part about floor 20; the rest of that session was about merging other branches.

1. **Vova:** "floor 20 is railway station, right? is it aroung 2500km x 2500km?"
   Agent: yes, the "Platform" floor, 2,621 km a side.
2. **Vova:** "is it programmably calculable? can you draw me the regions it's split by (regions sized around 10km/"side")"
   Agent: began tracing the borders; Vova interrupted it. Later answered that it is calculable: 65,536 regions of 10.24 km. The picture was offered and not drawn.
3. **Vova:** "what would be one with ~1km across? if too busy for a single image, choose a sub-region where it'd make sense"
   Agent: drew the middle 41 × 41 km cut to 1.28 km, the size nearest to 1 km (`floor-20-middle-1km.webp`).
4. **Vova:** "how much would one 1x1 km region be in terms of _pre-skewing_ number of rooms (NxN), and how much time would it take an average player to reach its border (post-skewing), factoring in both distance & complexity?"
   Agent: 256 × 256 rooms; about 2.7 h running or 6.7 h walking for a player who keeps one heading and remembers every room; the other kinds of player are in `findings.md`.
5. **Vova:** "how large can it be for it to be around half an hour running, headed in one direction (btw when you're headed in one direction, you'll likely to run into a dead-end at some point, is that factored in?)"
   Agent: about 100 × 100 rooms, which no region of the maze is: 64 takes 13 min, 128 takes 47. Dead ends are factored in. Asked whether this was for spacing out stations, and recommended regions of 128 if so. (verbatim in Last agent turn)
6. **Vova:** "This is for an actual metro train network I want to make on that floor. can you create a branch with your findings so far, I want to continue (relay-take) further explorations from there", on another account.
   Agent: made this branch, and measured the ways out of a region while at it.

## 3. Intent

An actual metro train network on floor 20, for players to use. Vova is still exploring: sizes and times first, design next. The half hour asked about in message 5 looks like how long a player should have to run to get somewhere, but Vova has not said so, nor that stations go one to a region.

## 4. Decisions

Nothing about the metro itself is decided. Terms used so far:

- **Region**: a square of 2^k rooms a side before the bending, the maze's own unit. **Cell**: the smallest, 16 rooms. **Block**: four regions cut from one.
- **Sizes are before the bending**; a bent region is about as large but uneven.
- **Recommended, not agreed**: 128 rooms, 640 m, as the region a station would serve. It beat 64 (13 min, too close to matter) and 256 (2.7 h, a quarter of players over 8 h). One each makes 16.8 million stations, 640 m apart.

## 5. Errors and dead ends

- "A hand on the wall never gets out" was told to Vova and then corrected: 1 in 11 does.
- Squares that are not powers of two were timed as if they were regions (160 rooms came out easier than 128): they cut across the maze's borders, so they say nothing about it.
- Tracing every bend exactly takes hours over the whole floor; `trace.ts`'s `least` leaves out the narrow ones.

## 6. State

- Branch `cube-metro-network`, off `main` at `e657e9e946`, holding only this folder. No PR, no plan, no source changed, nothing running.
- The scripts were merged into one kit after the measurements, and gave the same numbers on all 225 starts compared.
- As of 2027-01-01 no other branch or open issue is about a metro.

## 7. Pointers

- `docs/remove-before-merging/cube-metro-network/findings.md`: every number and how each script is run. Read it first.
- `src/cube/CLAUDE.md`: the world's rules. `src/cube/entities/world/maze/model/`: `maze-arms.ts` (gates), `doorways.ts` (doors and gaps), `maze-lens.ts` (the bends), `portal-counts.ts`.
- `src/cube/entities/theme/leisure/metro-platform/`: how the floor looks and sounds today.
- `src/cube-board/app/config/cube/`: the design board, where a decision about the metro gets its cards; `portals.yaml` is the nearest thing to it, another way of crossing the floor.
- The session this was relayed from: https://claude.ai/code/session_01WLCYzzCfftRqx9qqeiPViu. It is on another claude.ai account, so its transcript may not open from here.

## 8. Next step

Wait for the operator, who wants to "continue (relay-take) further explorations from there". Say the relay landed and where things stand in a few lines. This is design talk until Vova asks for a change: answer, measure, draw, and build nothing.

Open questions worth putting to Vova when they fit, none of them settled:

1. What the half hour is: the run from anywhere to the nearest station, or from one station to the next?
2. What the train is for: crossing 2,621 km, or getting out of the region one is stuck in? The first wants few, far stations and fast trains, the second very many.
3. Whether the lines nest as the regions do, a local line within a block and faster ones between bigger blocks. That would let a station know its lines from its place alone.
4. Whether the train comes by the shared clock, the same for everyone, and what a ride costs. The game already has a teleportation tax for turning up where one couldn't have walked (10 to 50 cubles, `beings-after.yaml` on the design board), and a train brings one exactly there: is the fare that tax, in place of it, or is a passenger let off?
5. Where the track runs: the maze fills the floor wall to wall, so a track takes rooms, goes under them, or is somewhere else altogether.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Yes, dead ends are counted: every step back out of one is in the total. I'll measure how much of the walk that is, and run the same player against regions of different sizes.

**About 100 × 100 rooms, or 500 m across, but the maze has no regions that size.** Its real regions double each time, so half an hour falls between two of them, a bit nearer the larger:

| Region | Across | Typical time, running | Luckiest quarter | Unluckiest quarter |
|---|---|---|---|---|
| 64 × 64 rooms | 320 m | 13 min | under 5 min | over 37 min |
| **128 × 128 rooms** | **640 m** | **47 min** | under 20 min | over 2 h 20 min |
| 256 × 256 rooms (the last one) | 1.28 km | 2.7 h | under 50 min | over 8 h |

The first two rows come from 672 simulated players on floor 20, all heading one way. Each doubling takes about 3.5 times as long. In the 128-room region, 37% are out within half an hour; in the 64-room one, 71% are.

**Yes, dead ends are factored in, and they're a big part of it.** When the player hits one, they go back to the most promising opening they haven't tried, and every step back counts. In the 128-room region, a typical run hits about 225 dead ends, and about 40% of all steps are spent going back over known rooms.

Two things pull the real time in opposite directions:
- **Faster:** my player steps into every dead-end room before giving up on it. A real one could often see from the doorway that there's no way on, which could save up to a fifth of the time.
- **Slower:** my player never forgets a room and never stops to think.

You also can't just draw your own 500 m regions. The maze's own borders have very few openings, and that's what makes them slow to cross. Lines I drawn in between were much easier: 160 rooms took about 26 minutes, less than the real 128.

Is this for something in the game, like spacing out stations? If so, I'd go with 128: it's "one more try before dinner" for most, and a missed dinner for the unlucky quarter.
```
