# What the operator said of the finalized branch, and what was made of it

Six review comments on the PR, and one on the squash message.

> that's not needed

On the paragraph about links in his voice entry. Dropped.

> what relevance does "signed in or not" have here? we're just reading, no?

On the privacy page. Dropped there, and from the squash message.

> probably a controversial one, but: can we make `.test.` linguist-generated?

Done, the kits tests share included.

> "Log" sounds like so much more than this specific use

The type is `Replay` now.

> is this (no this specifically but all of the sound stuff) DRY vs our entire
> voicing machinery in the cube?

It was not: the speech was a second, cruder copy. What both need is an app of
its own, `sound`, below the cube and the arcade.

> does this belong here or in roll itself?

In roll itself, where it is now.

> A race is no genre of its own [...] is a polar bear

Reworded, in the PR's body too.
