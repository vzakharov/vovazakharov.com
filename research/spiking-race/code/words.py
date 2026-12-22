"""The words the game races for: what the brain may say after the opening phrase.

Six words deep the tree branches into the likeliest few. From there each word
leads to the likeliest next one and, beside it, to a full stop. Where the stop is
the likelier of the two, the sentence ends a word later, or at once if that word
is a comma. It writes the game's own word list, breadth first: every word with
the space before it, its chance in percent, and how many words may follow it. A
few near-ties round the other way on another machine.
argv: the file to write.
"""

import sys
from pathlib import Path

from brain import *

GAME = Path(__file__).parents[3] / "src/tsim-demo/entities/race/rulebook/config/words.json"
WIDE, LONGEST = [4, 4, 3, 3, 2, 2], 14
text = [tok.decode([i]) for i in range(model.lm_head.weight.shape[0])]
odd = torch.tensor(["\n" in s or not s.strip() or "<" in s or not s.isascii() for s in text])
stop = torch.tensor([s.strip() in (".", "!", "?", "...", '."') for s in text])
(APOSTROPHE,) = tok("'", add_special_tokens=False).input_ids


def ahead(rows):
    """The chance of every next token after each of `rows`."""
    p = torch.empty(len(rows), len(text))
    for n in {len(r) for r in rows}:
        at = [k for k, r in enumerate(rows) if len(r) == n]
        for c in range(0, len(at), 64):
            some = at[c : c + 64]
            p[some] = last(torch.tensor([rows[k] for k in some])).softmax(-1)
    return p.masked_fill(odd, 0)


def grow(node, token, chance):
    kid = dict(row=node["row"] + [token], chance=chance, exits=[], ends=False)
    node["exits"].append(kid)
    return kid


def spell(before, kids):
    """An apostrophe takes its letters with it: 's, 'm, 've."""
    hang = [k for k in kids if k["row"][-1] == APOSTROPHE]
    if hang:
        for k, letters in zip(hang, ahead([k["row"] for k in hang]).argmax(-1).tolist()):
            k["row"].append(letters)
    for node, k in zip(before, kids):
        k["word"] = tok.decode(k["row"][len(node["row"]) :])


def full_stop(node, chance):
    node["exits"].append(dict(word=".", chance=chance, exits=[]))


percent = lambda p: round(100 * p)
spiking()
root = dict(row=TITLE[0].tolist(), word=" me", chance=100, exits=[], ends=False)
layer = [root]
for depth, wide in enumerate(WIDE):
    before, kids = [], []
    for node, p in zip(layer, ahead([n["row"] for n in layer])):
        for chance, token in zip(*(v.tolist() for v in p.topk(wide))):
            before.append(node)
            kids.append(grow(node, token, max(1, percent(chance))))
            kids[-1]["ends"] = depth >= 5 and bool(stop[token])
    spell(before, kids)
    layer = [k for k in kids if not k["ends"]]
for depth in range(len(WIDE), LONGEST):
    kids, over = [], []
    for node, p in zip(layer, ahead([n["row"] for n in layer])):
        halt, (chance, token) = p[stop].sum().item(), (v.item() for v in p.masked_fill(stop, 0).max(0))
        kids.append(grow(node, token, max(1, percent(chance))))
        over.append(halt > chance or depth == LONGEST - 1)
        node["halt"] = percent(halt)
    spell(layer, kids)
    for node, k, ends in zip(layer, kids, over):
        if ends and k["word"] == ",":
            node["exits"].clear()
            full_stop(node, 100)
            continue
        if node["halt"]:
            full_stop(node, node["halt"])
        if ends:
            full_stop(k, 100)
    layer = [k for k, ends in zip(kids, over) if not ends]

nodes = [root]
for node in nodes:
    nodes += node["exits"]
columns = dict(word=[n["word"] for n in nodes], chance=[n["chance"] for n in nodes], exits=[len(n["exits"]) for n in nodes])
out = Path(sys.argv[1]) if len(sys.argv) > 1 else GAME
out.write_text(json.dumps(columns, separators=(",", ":")) + "\n")
print(f"{out}: {len(nodes)} words  [{time.time() - started:.0f}s]")
