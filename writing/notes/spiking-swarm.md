# Notes: a spiking GPT-2 hosted by a swarm

The evidence under `writing/late-stage-agentic/drafts/spiking-swarm.md`: what was run, every result including the ones the article leaves out, and where its outside facts come from. The code is in `spiking-swarm/` beside this file.

## For Vova to decide

**Which opening.** The draft leads with the second one.

1. The question: “Can you take an ordinary neural net and turn it into a spiking one?”
2. The scene: 2,160 simulated computers, 30% of them dead, and an argument about switching off the rest.
3. The number: with 30% of its machines dead, GPT-2 guesses 15% of tokens right instead of 35%. Two rules borrowed from the brain bring it back to 33%.
4. The admission: I wanted neurons that fire and forget, and the version that worked had mostly stopped being a spiking net.

**Which title.** “Anthill Inside” is a placeholder with a joke in it. Others: “A Third of the Swarm Is Dead,” “Neurons by Mail,” “I’m at 14.”

**Where it runs.** `latestageagentic.com` is about agentic coding, and this isn’t. It sits in that channel’s drafts because its voice and form are the closest.

**Words put in your mouth.** The rest of the first person paraphrases what you wrote in the chat. These you never said:

- “I don’t mind” that the working version isn’t really spiking (you said “that’s not a bad thing”).
- “An idle question” (you said “curious”).
- That you could leave the swarm a question overnight or share it with a lot of people. That was Claude’s point.
- The last paragraph.

## Setup

GPT-2 small, 124M parameters, on WikiText-2. A “machine” holds 64 MLP neurons or one attention head of one layer: 60 pieces a layer, 720 in all, 2,160 with three copies. The embeddings are never broken. Copies are modelled by dividing the outgoing weights by their number.

- **Dead** machines send nothing. **Lying** ones send their neurons’ real activity from another moment in the text.
- **Listening harder** (homeostasis): each neuron’s gain is set so that its mean activity on about 3,000 tokens of other, unlabelled text returns to its usual level.
- **Fire together, wire together**: Oja’s rule over the three copies’ covariance, 40 iterations.
- **Relearning**: a ridge regression per layer, so the survivors reproduce the layer’s old output on text it saw while healthy. Solved in one step rather than grown.
- **Clicks**: a unit’s deviation from its resting mean, in steps of 1/15 of its 99.9th-percentile activity. Every message takes one to three rounds, at random, or never arrives.

## Running it

```bash
python3 -m venv venv && venv/bin/pip install torch transformers pyarrow
```

```bash
cd writing/notes/spiking-swarm && ../../../venv/bin/python dead.py .3 1
```

The originals ran on torch 2.16.0 (CPU) and transformers 5.27.1, one to four minutes each on one core. `T` sets the number of threads.

- `dead.py <share> <seed>`, `liars.py <seed>`, `relearn.py <seed>` — ordinary numbers, 3,066 tokens.
- `settled.py <seed>` — clicks once every one has landed, about 3,000 tokens.
- `levels.py <levels>` — how finely a number has to be cut into clicks, and the swarm at that many levels with nothing lost and one click per round.
- `chatter.py` — which neurons need the most clicks, and which layers are still talking.
- `swarm.py <label> [key=value …]` — clicks round by round, 320 tokens.

## Results

“Right” is the next token guessed right, “same” is the same guess as the healthy model. Two values are two random draws of the broken machines.

### Ordinary numbers

| Condition                                           | Right        | Same         |
| --------------------------------------------------- | ------------ | ------------ |
| Healthy                                             | 35.3%        |              |
| 10% dead, one copy (one draw)                       | 28.1%        | 53.5%        |
| 10% dead, three copies (one draw)                   | 32.5%        | 74.4%        |
| 10% dead, three copies, listening harder (one draw) | 35.7%        | 92.7%        |
| 30% dead, one copy                                  | 4.5%, 7.9%   | 8.5%, 14.4%  |
| 30% dead, three copies                              | 14.6%, 14.7% | 25.0%, 26.8% |
| 30% dead, three copies, listening harder            | 32.9%, 32.9% | 73.8%, 75.4% |
| 10% lying, one copy                                 | 27.4%, 22.9% | 53.7%, 42.9% |
| 10% lying, three copies                             | 33.5%, 32.9% | 73.4%, 69.6% |
| 10% lying, three copies, wiring together            | 34.5%, 34.5% | 87.1%, 81.4% |
| 10% gone for good, one copy                         | 28.1%, 29.1% | 53.5%, 53.4% |
| … after relearning                                  | 34.7%, 33.7% | 80.9%, 75.6% |
| 30% gone for good, one copy                         | 4.5%, 7.9%   | 8.5%, 14.4%  |
| … after relearning                                  | 28.9%, 29.2% | 54.0%, 56.8% |

With 30% dead, 3.5% and 3.1% of the units lose all three copies.

### Clicks, once every one has landed

| Condition                                | Right        | Same         |
| ---------------------------------------- | ------------ | ------------ |
| Healthy, ordinary numbers                | 35.6%        |              |
| Clicks, nothing wrong                    | 35.3%        | 87.1%        |
| 30% dead, three copies                   | 22.3%, 24.5% | 36.4%, 42.2% |
| 30% dead, three copies, listening harder | 32.8%, 34.2% | 72.8%, 74.4% |

On 320 tokens, 7 levels give 63.5% the same, 15 give 88.4% and 31 give 93.1%.

### Clicks, round by round

320 tokens, so about ±3 points. The healthy model gets 35.2%.

| Condition                                                       | Right        | Same         | Rounds             |
| --------------------------------------------------------------- | ------------ | ------------ | ------------------ |
| One click a round, nothing lost                                 | 34.6%        | 87.7%        | still going at 400 |
| “×40” allowed, nothing lost                                     | 34.9%        | 87.4%        | 74                 |
| 10% lost, one copy                                              | 1.9%, 2.5%   | 3.8%, 2.5%   | 74                 |
| 10% lost, three copies                                          | 15.4%, 12.6% | 25.2%, 22.0% | 74                 |
| 10% lost, three copies, forgetting 5% a round, listening harder | 28.6%        | 49.1%        | stopped at 100     |
| 10% lost, three copies, running totals                          | 34.3%, 34.6% | 84.3%, 81.8% | 74                 |
| 10% lost, 30% dead, three copies, totals, listening harder      | 30.8%, 32.7% | 62.9%, 70.1% | 74                 |

At round 400 of the first row the units were still sending 669,624 clicks a round. The neuron that needs the most clicks, an MLP one in the first layer, needs 627.

## Arithmetic

- **Waiting**: 100 layers × 2–4 trips × 40 ms = 8–16 s per token, 67–133 minutes for 500 tokens. The layer count, trips and delay are assumptions.
- **Margins**: the standard error at 35% is 2.7 points over 320 tokens and 0.9 over 3,066.

## Outside facts

- HALO, [arXiv 2601.11676](https://arxiv.org/abs/2601.11676), Table II: Llama-3.1-8B int4 on TinyGSM8K, a quarter of the neuron groups behind a link losing 10% of packets, 71.6% → 44.4%. Exposing only the quietest groups gives 70.0%, only the loudest 24.4%.
- Petals, [arXiv 2312.08361](https://arxiv.org/abs/2312.08361): BLOOM-176B on 14 servers across Europe and North America, 0.83 steps/s at 128 tokens and 0.79 at 2,048.
- SpikeZIP-TF, [arXiv 2406.03470](https://arxiv.org/abs/2406.03470). The exact mapping, [arXiv 2212.12522](https://arxiv.org/abs/2212.12522).
- Slow-growing damage against strokes: Desmurget and colleagues, 2007, [doi 10.1093/brain/awl300](https://doi.org/10.1093/brain/awl300).
- One neuron, five to eight layers: Beniaguev, Segev and London, Neuron, 2021, through [Quanta](https://www.quantamagazine.org/how-computationally-complex-is-a-single-neuron-20210902/). The neuron imitated was a simulated one.
- Synapses that fail more than half the time: Allen and Stevens, 1994, [PMC45023](https://pmc.ncbi.nlm.nih.gov/articles/PMC45023), on contacts in the hippocampus. Other synapses are far more reliable.
- Hex and its sticker: [the L-Space wiki](https://wiki.lspace.org/Hex).
