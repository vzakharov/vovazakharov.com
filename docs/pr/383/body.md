## Summary

- Floor 20 has the metro it always looked like it should have. A quarter of the maze's region borders carry a line: two tracks a metre down in a narrow, dark tunnel. Where lines meet they touch and turn away, and one changes by a hall between the platforms.
- Every station has a look of its own (out of 414,720), a name no other station has, a map of the lines about it, and signs saying where its lines end. One walks in from the maze through an arch with the name on it.
- On the tracks one loses one's footing now and then, puddles splash, and a platform can be climbed back onto. Service passages end at a door marked for staff, and rooms only the tracks lead to are backrooms, furnished as the office of floor 2.
- A tunnel's far lamps fail before its dark, so nothing is seen to stop short. Rooms ahead are worked out in a worker, and whoever outruns it meets a sheet across the way: "Loading your experience. Pardon the inconvenience", signed by your friends at Cubeworks.
- `/cube/metro` shows a station at random, live from a camera over its platform, and finds one by its own word.
- Any place is worked out from that place alone, in any world: nothing is stored, listed or fitted to this one.
- A room somebody had bought where a track runs now is gone, and its sign says so: "until things changed". Nobody has lost one yet.
- Two switches, both on unless the repository's variable says `off`: `CUBE_STATION_ARCHES` and `CUBE_TUNNEL_SLANTS`.
- Left for later: trains, whatever "sin" is to be called on the tracks, and floor 21, whose ceiling has a metro in it and hasn't noticed.

## QA Checklist

On foot the floor takes weeks to cross, so each of these starts a walk at once, put after `/cube` in the address bar of whatever serves the branch:

- a tunnel, a station ahead: `#lAHwB4jXRaA4SdmhJzdQBXs`
- a tunnel with lamps failing far ahead: `#lAGYW9wkRoEG9kmWOKwGMwc`
- a station's platform: `#lAHikfBAkgOWCvWnBARMiT8`
- another station, to compare: `#lAGGiIqS_WYGMRFgjI1zQD0`
- a hall between two lines: `#lAF3SGV-X8Dtd_BqRiqHKus`
- a station's map: `#lAFw2L1aHVK0fr4cbMypFm4`
- an arch, from the maze: `#lAG0-Tf0tgYgHOa92u1-oKU`
- a staff door, from the maze: `#lAFk-PsTJ1fCexV_CgGij6I`, and from the tunnel: `#lAFiAAsECqz5OQvJFGAyWu8`
- a platform's dead end: `#lAFqsolImn8cZSNQvwSM2bk`
- a backroom: `#lAHL3tnFp_3D5hcMMUrbG1s`

- [ ] `tunnel` — go along the track towards the light: it opens into a station
- [ ] `far-lamps` — walk towards a tunnel's far lamps: they dip, then only try to start, then are dark, and each catches as you come up to it
- [ ] `footing` — run along the track, then walk: your footing goes now and then, less at a walk, and puddles sound
- [ ] `step-off` — step off a platform: you fall a metre, land on gravel that crunches, and climb back up facing the platform, or take the steps at its end
- [ ] `stations` — walk from one station to the next: colours and columns differ, and each shows its own name and a map with itself in the middle
- [ ] `arch` — come in from the maze: the arch is as wide as the room, dressed as the station, its name on both sides
- [ ] `directions` — follow a sign's arrow in a hall: on the platform the signs name the same line's ends, one each way, and the track left leads to the left one
- [ ] `dead-end` — the dead end of a platform has a for-sale sign, and can be bought like any room
- [ ] `way-out` — from any room near a tunnel there is a way out without a portal
- [ ] `staff-door` — the staff door has its plaque on the maze's side and none on the tunnel's
- [ ] `backroom` — a room only the tracks lead to is floor 2's office, its carpet and sounds included
- [ ] `lost-room` — a room bought under a track has its sign and nothing else, and reading the sign says it was a room until things changed
- [ ] `hunted` — a revenant after you in a tunnel comes straight along it
- [ ] `same-for-two` — two browsers in one station see the same walls, name and map
- [ ] `been-before` — in a browser that knew floor 20 before, a mannequin points at a portal that is there
- [ ] `metro-page` — `/cube/metro` shows a station live, another on asking, and finds "fotfuk" but nothing for "hill"
- [ ] `loading-sheet` — run through a maze straight after loading, on a slow machine: where rooms are not worked out yet the sheet hangs across the way, and goes once they are
- [ ] `frames` — running along a tunnel and turning round in a hall are as smooth as in the maze, on a real graphics card

| Item | Automatable | Covered? | Notes |
| --- | --- | --- | --- |
| `tunnel` | unit | ✅ | `metro.test`, `footing.test`, `trackside.test`, `slant-tunnel.test` |
| `far-lamps` | unit | ✅ | `bulblight.test`, `faltering.test`, `bulbs-near.test`; how it feels is for a person |
| `footing` | unit | ✅ | `slip.test`, `puddle.test`, `footstep.test`; how it feels is for a person |
| `step-off` | unit | ✅ | `fall.test`, `climb.test`, `earshot.test`; how it feels is for a person |
| `stations` | unit | ✅ | `station-look.test`, `names.test`, `chart.test`, `station-board.test`; whether it is pretty is for a person |
| `arch` | unit | ✅ | `station-arch.test`, `body-arch.test`, `arched-wall.test` |
| `directions` | unit | ✅ | `ways.test`, `station-ways.test`, `station-board.test` |
| `dead-end` | unit | ✅ | `sale.test` |
| `way-out` | unit | ✅ | `metro.test` over real regions |
| `staff-door` | unit | ✅ | `service.test`, `plaque.test` |
| `backroom` | unit | ✅ | `metro.test`; 3.2 million rooms were swept once besides |
| `lost-room` | unit | ✅ | `sale.test`, `suite.test`, `station-board.test` |
| `hunted` | unit | ✅ | `route.test`; a hundred hunts were simulated once besides |
| `same-for-two` | unit | ✅ | `metro.test` pins the floor's digest, the same from wherever it is asked |
| `been-before` | unit | ✅ | the layout's number goes into what a browser remembers; `portals.test`, `metro.test` |
| `metro-page` | unit | partly | `any-station.test`, `called.test`, `cctv.test` cover the roll, the search and the camera, not the page |
| `loading-sheet` | unit | partly | `ends.test`, `glitches.test` cover where it hangs and how it breaks up, not how it looks |
| `frames` | manual-only | — | timed on a processor only: working out what is in sight took up to 622 ms a step and takes 10 ms at most |

https://claude.ai/code/session_01DaohkEYsTZWjqmxZE9uaHA

---
_Generated by [Claude Code](https://claude.ai/code)_