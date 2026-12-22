"""How many extra spikes make the brain say another word.

A team that knows what every spike would do adds them where they help most,
looks again, and stops once its word is the likeliest. It grows by a fifth at a
time, so a count is right to within that.
options: job=places  the runner-up word and a full stop, after passages of text
         job=sentence  a full stop after each word of `text`
         job=blind  extra spikes with no aim at all; `first` and `count` pick passages
"""

from brain import *

o = options(job="places", first=0, count=10, text="", seed=1)
STOP = word(".")
MOST = 4000


def team(x, target):
    """The size of the team that gets `target` said, or None past `MOST`."""
    extra, size = torch.zeros(1, TOTAL), 0
    while size <= MOST:
        help_, logits = pull(x, target, extra)
        if logits.argmax() == target:
            return size
        help_[extra[0] != 0] = 0
        more = help_.abs().topk(max(1, size // 5)).indices
        extra[0, more] = help_[more].sign()
        size += len(more)
    return None


def chances(x):
    spiking()
    return last(x)[0].softmax(-1)


places = [passage(50_000 + 9_000 * k, 160) for k in range(o["first"], o["first"] + o["count"])]
if o["job"] == "places":
    for k, x in enumerate(places, o["first"]):
        p = chances(x)
        second = p.topk(2).indices[1].item()
        for goal, target in (("runner-up", second), ("full stop", STOP)):
            show(exp="steer", goal=goal, place=k, chance=p[target].item(), likeliest=p.max().item(), team=team(x, target))
if o["job"] == "sentence":
    x = enc(o["text"])
    for n in range(TITLE.shape[1], x.shape[1] + 1):
        p = chances(x[:, :n])
        show(exp="stops", text=o["text"], at=n, after=tok.decode(x[0, n - 1]), chance=p[STOP].item(), team=team(x[:, :n], STOP))
if o["job"] == "blind":
    g = torch.Generator().manual_seed(o["seed"])
    for size in (100, 1000, 10_000):
        changed = 0
        for x in places:
            calm = chances(x).argmax()
            extra = torch.zeros(1, TOTAL)
            where = torch.randperm(TOTAL, generator=g)[:size]
            extra[0, where] = torch.randint(0, 2, (size,), generator=g).float() * 2 - 1
            spiking(extra)
            changed += int(last(x)[0].argmax() != calm)
        show(exp="blind", size=size, first=o["first"], places=len(places), changed=changed)
