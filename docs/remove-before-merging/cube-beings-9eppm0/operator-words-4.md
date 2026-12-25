# The operator's words, 24 December, later

Continues `operator-words-3.md`, verbatim and in order.

On my saying that one failing test left a bought room by a second way out:

> why would it have a second exit? by definition, we can only buy a room that
> has 3 sides closed -- either by walls or by borders of another of your rooms.
> how can there be two exits?

Answered: it cannot; the test had marked a corridor's room as bought, and now
leaves by the one door.

On my answer that "revenant" is the better word, the rename small, with nothing
saved to change, and on my asking whether to rename avengers to revenants
everywhere, the two lines players see included:

> yes pls

While the rename was being checked:

> can we ship what we have now, after the changes, to preview?

> it seems I can no longer open a door with E when the (big) map is open

> and, as we're talking about terminology anyway, does "Arson" fit as a tag?

> (a picture of the whole map's bottom left corner, the count of matches drawn
> over its scale) map scale overlays ammo

> let's make numeric room ids until 9999, and dahnencoded ones afterwards

> (a picture of an ice rink's room, a piece of its corner under the ceiling
> hanging loose before a door) what is this? some kind of a happening or a bug?
> :)

> what's max matches/matchbox right now?

> \> 40 is the most a matchbox can hold, and 10 the most you'll find in one.
>
> how much fit (visually) in a single row? I'd make this the maximum; this'll
> also make sense if your matchboxes empty, this will refill them (once all
> previous are full); if ALL matchboxes are full, you can't take another match
>
> \> shall I make the trim break off with the loose corner
>
> show me how it'll look

> (a picture of the whole map's foot, the scale over the zoom buttons) let's put
> it to the left of the button row; also let's make glyphs for the other buttons
> instead of captions

> \> Eight fit side by side in the drawer
>
> alright, then 8 is max per matchbox, and max to find

> for teleportation tax: let's make first one 10, next one 20, and so on until 50
> (max, counted within the last hour). moving to room is always 10

> frankly my mind doesn't process either, maybe try other, more norma rooms? :)

(On the picture of the loose corner on the rink, floor 51: the block as it is,
and the corner itself come away with its trim.)

> maybe we don't need ammo on the map at all, and move scale back to bottom left?

> (on the loose corner in plainer rooms) frankly neither looks convincing so i
> just wouldn't touch it as we have more important things this run :)

> btw when was the last time we updated the board?

> (two pictures: a revenant outside his door on floor 37 with the camera behind
> it, and the room menu's footage of the same spot, empty) I don't see the being
> standing in front of my door on the cctv (I don't see me either, but we won't
> be fixing that now)

> let's also auto-lower "weapon" when in map mode, if we're hiding ammo anyway

> from what distance do revenants attack? I feel it's too far away, intuitively

> let's make teleportation tax reversible: you can click a glyph on the tag (idk if a button/button combination makes sense too), and you're brought back where you should be, and the tax is reversed. / or maybe better to make a timer _before_ it is applied?

> let's finalize

> i logged out and logged in from another account, and I see the map that the other one had -- I suppose it's because we're not storing them with google drive? no need to fix here, just to understand.
>
> also for future (maybe after merging this one): let's keep figures of signed out players at the spot where they signed out

> "More than you have" reads confusing, if not too final yet, let's change to "Not enough [cuble glyph]" (no need to re-polish after that)

(On the two proposals of the review of the whole change: the live ledger open to
anybody, and 400 cubles again after "Delete my data".)

> 1- the fact that all data is public is a feature, not a bug. I assume no one can track it back to your actual google account though (pseudonymity). If this is true and there are claims to the otherwise in documentation, the latter is what needs to be changed. If this is false, let's continue talking.
>
> 2- again, what seems to be the problem here? if you delete your account and restart, I imagine you are an entirely new player, with no rooms in possession, no matchboxes/matches, etc. You can't hoard rooms by deleting your data, or can you (e.g. because the id you get after re-signing-in stays the same?)? If you can, that's the part to fix. If you can't, that's functioning is intended. One thing perhaps worth fixing is that revenants stop chasing who was never there, and any items taken/rooms bought/etc. get to their initial state, but that's something for a new run, not to fix here.
