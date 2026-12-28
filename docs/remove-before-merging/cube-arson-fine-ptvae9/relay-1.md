# Relay 1 — the price of arson in the cube

## Standing constraints

None were given in this session.

## The conversation

1. **Operator:** should we lower the price of "arson"? let's consider the pros and cons
   - **Agent:** Read it as the fine for burning a mannequin in the cube, and argued for keeping it at 49: matches and mannequins are the scarce part, not cubles, and the fine is the moment of choice. Pointed out that whoever rises with under 50 cubles pays no resurrection tax, so arson is cheaper than the "one day's gift" sum says. For more fires, suggested making matches easier to find before touching the fine. Asked two questions: whether 49 felt like too much in play or he wants more revenants on the loose, and whether dying free when broke is a mercy he meant or a loophole. (verbatim in Last agent turn)

The park that wrote this file was the cache keepalive's last wake, not an operator message. The operator has answered neither question.

## Intent

The operator opened a design discussion and asked for pros and cons, not for a change. Nothing has been ruled out and no change to the price has been asked for.

## Decisions

None are taken. The agent's recommendation, which the operator has not responded to, is to leave the fine alone.

Terms:

- **Arson** — the tag's word for setting a mannequin alight. In code the `Payable` is `mannequin`, base 50, which `charming` turns into 49 from floor 10 down.
- **The broke-death gap** — `levied` in `src/cube-backend/app/live/floor.ts` charges nothing to an account short of the tax, and its docstring says so on purpose ("nothing is held up"). Whether the effect on the economy was intended is the open question: with 100 cubles, two matches and two fires leave 0, and both deaths are then free.

Facts worked out in the session, not written in the tree:

- The most a gift may leave a player with is 400, so floor 9 arson (239) is within reach on gifts and floor 8 (1,899) is not. The base would have to fall to about 10 for floor 8 to fit (379).
- A base of 25 comes out at 29, not 24, since `charming` rounds to the ten before taking one off.
- Lowering the base breaks the sum "match 1 + fire 49 + death 50 = 100, one day's gift", which is stated in the comment on `resurrection` in `price.ts` and on the board card `being-resurrection`. The prices themselves are also stated on the card `being-prices` and pinned in `price.test.ts`.
- The public ledger's copy of 2026-12-27 holds two accounts and two burnt mannequins, both lit by the same account, which had 41 cubles and 4 matches left. The other account had its first 400 and no purchases. An entry is overwritten when its thing changes again, so two is a floor on the number of fires, not a count.

## Errors and dead ends

None.

## State

- Branch `claude/cube-arson-fine-ptvae9`, renamed from `claude/wizardly-hopper-ptvae9`, which was never on `origin`. It sits on `main` at 66c1e6c90 and adds only this file.
- No PR, no plan file, no CI, no scheduled check-in. No artifact was published or watched.
- No source was changed.
- Estimate, whole and unsplit: 1 h senior game-designer — "pricing a deterrent needs judgement of the game's economy and of what the fine is for, read against the ledger".

## Pointers

- `src/cube/entities/world/model/price.ts` — `BASES`, the curve, and the tax rates.
- `src/cube-backend/app/live/floor.ts` — `charged` and `levied`.
- `src/cube-backend/app/live/orders.ts` — `lighting` takes the fine, `risen` the resurrection tax.
- `src/cube-backend/entities/ledger/model/ledger.ts` — the gifts and their cap.
- `src/cube-board/app/config/cube/beings.yaml` and `beings-after.yaml` — the board cards on prices, gifts and death.
- `docs/cube-payments/plan.md` — shelved; selling cubles for money is not built yet.
- The ledger's nightly copy: `git fetch origin ledger && git show origin/ledger:ledger.json`.
- This session's transcript: https://claude.ai/code/session_01MZoAKDyfkM9Wy7ZYSxem2V

## Next step

Wait for the operator. The discussion is open, and two questions are his to answer: whether 49 felt like too much in play or he is after more revenants, and whether a free death when broke is meant. Continue the discussion from whatever he says; change no price unless he asks.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Rung 2, a question rather than a change. I'll find out what arson currently costs before passing judgement on it.

Arson here is the fine for burning a mannequin in the cube, so nobody needs a lawyer. Next I'll read the price curve and the board's record of why it's set where it is.

The curve is clear. What's missing is the income side and whether anyone actually commits arson. The public ledger can answer the second, so I'll check both.

The gift is one day's worth: match 1 + fine 49 + death 50 = 100, and that's deliberate. Next, the actual crime statistics.

Two arsons on the record. One last check: what death actually costs somebody who's already broke, since that decides what arson really costs.

Hi Vova! I'd keep it at 49: the price isn't what's holding arson back, and the sting is doing a job. This is about the cube's fine for burning a mannequin, which I mention for the benefit of anyone reading over your shoulder.

**For lowering it**
- **More fires means more of the best part.** The chase is the main event, and 49 is half a day's gift.
- **It does sometimes stop people.** In the ledger's 27 December copy, the only active player has 4 matches and 41 cubles, 8 short of a sin. I have my suspicions about who that is.
- **It wouldn't disturb the upper floors.** Floor 8 costs 1,899 now, and nobody living on gifts could afford it until the base price fell to about 10.

**Against**
- **A new player can already afford plenty.** The first 400 cubles cover eight fires, matches included. What's scarce is matches (one room in 16) and somebody to use them on.
- **The fine is the moment of choice.** You see the burnt tag, you know the price, and you do it anyway. At 9 cubles it's a vending machine, and "you create the monsters" needs a bit more ceremony than that.
- **It breaks a neat sum.** Match 1 + fire 49 + death 50 = 100, exactly one day's gift.

**Arson is already cheaper than that sum says.** Anyone with under 50 cubles when they rise pays no resurrection tax at all (`src/cube-backend/app/live/floor.ts:132`). So with 100 cubles you can light two mannequins, go broke, and die twice for free. Death, it turns out, does not chase small debts.

If you want more fires, I'd make matches easier to find before touching the fine. That gets people to the choice more often without making it cheaper.

The evidence is thin, though: two accounts and two arsons on record, both by the same player. The other account still has its 400 untouched, so price isn't what stopped them.

What prompted this: did 49 feel like too much while you were playing, or are you after more revenants on the loose? The first is about the fine, the second is more about matches. And is dying free when broke a mercy you meant, or a loophole?
```
