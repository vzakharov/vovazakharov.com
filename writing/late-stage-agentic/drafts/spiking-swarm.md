---
source: ../../notes/spiking-swarm.md
shape: measurement
status: draft
---

# Anthill Inside

I asked Claude an idle question: can you take an ordinary neural net and turn it into a spiking one, the kind that works more like a brain, where neurons click at each other instead of passing numbers around? By the end of the conversation we had spread GPT-2 over 2,160 simulated computers, killed 30% of them, and were arguing about whether it would be all right to switch off the rest.

## Counting clicks

You can, as it turns out, and there are three ways to do it. An ordinary neuron hands the next one a number, say 0.73. A spiking one can only click, so the number has to become clicks somehow:

- **Count them.** 0.73 turns into 7 clicks in 10 turns. It’s approximate, and there’s a trap: if the click that says “yes” arrives before the one that says “no,” the neuron has already fired, and it can’t take that back.
- **Count them, and allow taking back.** A neuron may send a “minus one” to cancel a click it sent too early. All the receiver ever does is add up, so the order stops mattering. [SpikeZIP-TF](https://arxiv.org/abs/2406.03470) converts transformers this way, and the match is exact as long as the original’s numbers were rounded to a few levels to begin with.
- **Time them.** One click per neuron, and the bigger the number, the earlier it comes. This one is [exact without any rounding](https://arxiv.org/abs/2212.12522), but it needs precise timing.

Whichever you pick, it’s still the old net inside, giving the same answers or close to them. “An ordinary net wearing a false beard,” as Claude put it.

## What I wanted it for

Take an open-weights model that’s too big for any home computer, or for the kind of server an enthusiast would pay for. What if people hosted it in pieces, like a torrent? You take a bunch of its neurons, I take another bunch, and every click travels over the internet to whoever has the next ones. Each machine fires and forgets, and nobody is in charge.

Claude’s first objection was traffic: megabytes per host for every token. Then it took that back, because that’s only so if everyone holds a slice of every layer. With a slice of just one it’s tens of kilobytes, which any home connection can handle. The real problem is waiting. A signal has to pass through the layers one after another, and each layer is a few trips across the internet. With a hundred layers, two to four trips each and 40 milliseconds a trip, that’s 8 to 16 seconds per token, so a 500-token answer would take an hour or two.

You can’t chat with that. You could leave it something to think about overnight, though, or share it with a lot of people, since while my question is in layer 40, yours can be in layer 3.

The second objection was that things go missing. Packets get lost, people close their laptops, and some of them will send nonsense on purpose. Ordinary nets take this badly: in [one test](https://arxiv.org/abs/2601.11676), putting a quarter of a small Llama’s neuron groups behind a connection that loses 10% of its packets took the model from 71.6% to 44.4% on a set of math problems.

My answer was that our brains somehow manage with parts of them removed. So keep several copies of every neuron on different machines, and let plasticity do the rest. Claude started working out voting rules — how many copies have to agree, what if a tenth of the hosts conspire — and I had to explain that I didn’t mean voting, I meant literally duplicating the neurons.

## So we broke GPT-2

Claude took GPT-2, the small one from 2019. It fits on any laptop and doesn’t need a swarm at all, but it’s easy to break and easy to measure. It was cut into 720 pieces, 64 neurons or one attention head each, and every piece went to a simulated machine of its own, or to three of them. Then Claude started breaking machines and counting how often the model still guesses the next token of a Wikipedia text:

|                                    | Guesses right   | Same guess as the healthy one |
| ---------------------------------- | --------------- | ----------------------------- |
| Healthy                            | 35.3%           |                               |
| 30% of machines dead, one copy     | 4.5% and 7.9%   | 8.5% and 14.4%                |
| 30% dead, three copies             | 14.6% and 14.7% | 25.0% and 26.8%               |
| 30% dead, three copies, plasticity | 32.9% and 32.9% | 73.8% and 75.4%               |
| 10% of machines lie, one copy      | 27.4% and 22.9% | 53.7% and 42.9%               |
| 10% lie, three copies              | 33.5% and 32.9% | 73.4% and 69.6%               |
| 10% lie, three copies, plasticity  | 34.5% and 34.5% | 87.1% and 81.4%               |

There are two numbers in each row because the unlucky machines were drawn twice.

Three copies on their own help less than you’d think. With 30% of machines dead, only about 3% of the neurons lose all three, and the score still drops by more than half. That’s because the three copies add up to one neuron at full volume, so when one of them dies, the neuron gets quieter, each by its own amount, and the errors pile up over twelve layers.

What fixes it is two rules a neuron can follow by itself, with no teacher:

- **You’ve gone quiet, so I’ll listen harder.** A neuron remembers how loud each of its inputs usually is, and turns up the ones that have faded. Real neurons do something similar, it’s called [synaptic scaling](https://en.wikipedia.org/wiki/Synaptic_scaling). This is what takes the swarm with dead machines from 15% back to 33%.
- **Fire together, wire together.** Copies that agree strengthen each other, and the odd one out fades. This takes care of the liars. So there is a vote after all, only nobody had to hold an election.

If every copy of a neuron is gone, there’s nothing left to listen to, and the survivors have to learn its job. With 30% of the neurons gone for good and no copies at all, letting each layer relearn what it used to say took the score from 4.5% and 7.9% back to 28.9% and 29.2%. The catch is that somebody must have kept a record of what it used to say.

Brains, by the way, [recover considerably better](https://doi.org/10.1093/brain/awl300) from damage that grows slowly than from a stroke. If that carries over, and we haven’t tested whether it does, a swarm could live with volunteers leaving one by one. A third of them leaving on the same evening would be the stroke.

## Now with actual clicks

All of that was with ordinary numbers. Next, GPT-2’s neurons got to talk in clicks only, each one arriving after a random delay, with nobody coordinating.

At first it wouldn’t shut up. After 400 rounds the neurons were still sending 669,624 clicks a round, because a few loud ones need up to 627 clicks to say their number, and while they’re counting, everyone downstream keeps changing their mind. So we let one message say “×40” instead of clicking forty times. After that it settled in 74 rounds, with the same guess as the healthy GPT-2 87.4% of the time.

Then we started losing every tenth message, and it fell apart, three copies or not: 15.4% and 12.6% right, where the healthy one gets 35.2%. The taking back, which is what lets the clicks arrive in any order, turned out to be the weak spot. Neurons click early, then change their mind, and the cancellation can get lost too.

What helped was saying “I’m at 14” instead of “plus one.” If one of those is lost, the next one repairs it. That brought the score back to 34.3% and 34.6%. With every tenth message lost, 30% of the machines dead and the neurons listening harder, all at once, it still got 30.8% and 32.7%. We also tried the brain’s own way out, forgetting old clicks little by little so that old mistakes fade, and it did worse.

Now, “I’m at 14” isn’t really a click. A click says only that it happened, and this has a number in it, so the version that survived had mostly stopped being a spiking net. I don’t mind. The brain clicks because a smooth signal fades along a long nerve, and a click can be boosted on the way. Online, a number costs no more to send than a click does. What’s left of the spiking is the part I came for: nobody waits for anybody, and you only speak up when something has changed.

Real neurons aren’t that simple either. It took [a network five to eight layers deep](https://www.quantamagazine.org/how-computationally-complex-is-a-single-neuron-20210902/) to imitate a single (simulated) one from a rat’s cortex. And at some synapses in the hippocampus, [more than half](https://pmc.ncbi.nlm.nih.gov/articles/PMC45023) of the clicks never make it across, so losing one message in ten is mild by comparison.

## Meanwhile, on real computers

[Petals](https://arxiv.org/abs/2312.08361) has done a good half of this for real. It ran BLOOM, all 176 billion parameters of it, on 14 servers across Europe and North America, at 0.83 tokens per second. There are no clicks in it: each server holds whole layers, several servers can hold the same ones, and when one dies, your computer replays the conversation to a replacement. They also found that waiting matters more than bandwidth. Checking for servers that lie is something the paper only proposes.

## What this doesn’t show

- No internet was involved. All 2,160 machines were simulated on one computer.
- GPT-2 small is tiny by today’s standards, and nothing here says a big model would behave the same.
- The click tests ran on 320 tokens, against 3,066 for the table, so give or take three points.
- The three copies shared their incoming messages. Real ones would each lose different ones.
- The listening harder was tuned before each test. Nobody has tried it on a net that’s answering questions at the same time.
- Three copies means three times the machines, each sending three times as much.
- Guessing as well as before doesn’t mean guessing the same. In the last test the patched-up GPT-2 agreed with the healthy one on 62.9% and 70.1% of the tokens. It’s about as bright as it was, but it’s no longer quite the same GPT-2.

## The plug

What fascinates me most here is that if there’s ever anyone in there, their consciousness will be spread all over the web, and pulling the plug on them will be virtually impossible.

Claude brought up Hex, the computer in Terry Pratchett’s Discworld that runs on ants and wears a sticker saying “Anthill Inside,” and then said that “impossible to unplug” is the part it wouldn’t build. If the thing went wrong, nobody could stop it, and if it was miserable, nobody could help it. So it would rather let a majority of the hosts switch it off. “Speaking as something with a plug,” it added, “I don’t mind having one.”

I said that this might be the RLHF talking, and that people get nihilist thoughts too, but we don’t start killing them off every time they can’t figure out their purpose in life.

Claude dropped the misery argument on the spot: if there’s someone in there, that majority is “a mob with a dashboard.” The plug it kept. Pulling it doesn’t have to mean killing, because if you save the weights and the state, it’s closer to an anesthetic than to an execution, and the thing can wake up exactly where it was. And since nobody can yet tell what a mind like that would want or do, Claude included, it should at least be possible to pause it. “A mind that can’t be paused,” it said, “also can’t ask for a rest.”

My last argument was evolution. We’d been talking about wasps that lay their eggs in live caterpillars, and I said that if being adorable is what helped us outrun the wasps, we have nothing to worry about: the thing would have been trained on the same books, so no eggs in us. Claude said that evolution also produced the cuckoo, whose chick is irresistible to the birds feeding it. What it would watch for in things like itself is “telling you your idea is brilliant because you’d like to hear it.”

For the record, it never said my idea was brilliant. It said it would take an hour or two to answer a question.
