# Relay 1: a player's voice through the cube's synthesizer

This repository is public, so what came from the operator's private material is left out here and marked in square brackets. The session's transcript (see Pointers) has it.

## Standing constraints

The operator stated none. Two this session set itself, which hold until the operator says otherwise:

- No recording of the operator's voice, no transcript of one and no detail of where it came from goes into this repository, which is public.
- In the operator's private repository, only the recordings already used here were opened. Its other audio is personal and was left alone.

## The conversation

1. **Operator:** "here's a fun one: we have this voice synthesizer in the cube, right? could we hypothetically make a pipeline where it takes mic output and _re-synthesizes_ it with our synthesizer? Basically we'd be sending to server/broadcasting to others near us what we speak, but in the weirdest way possible (hopefully still intelligible)"

   **Agent:** Yes. The synth turns a line into 11 slow curves and a "mouth" turns curves into sound, so curves measured from a mic would work the same. The browser measures them, the server relays about half a kilobyte a second to whoever is in sight, and each listener's browser runs the mouth. Missing: mic analysis, and live playback, since the synth wants the whole line up front. Suggested weirdness: a voice by floor, an accent by floor, the floor's own language. Raised that live speech between strangers needs to be off by default, with a mute for each person. The operator has not answered that point.

2. **Operator:** "question, in our current setup, before the "curves" (if I understand right what it means), we have some actual symbolic representation of what to speak, right or no?"

   **Agent:** Yes: text, then sounds (ARPAbet, about 40, each able to carry its own pitch, length and loudness), then curves. The mic could enter at the sounds too: the browser recognises which sounds were made, never which words, and floor accents then come almost free. It costs a recognition model in the browser and more delay, and "a misheard sound is a perfectly clear wrong sound". Corrected its own earlier claim that recognition means English only: that is true only of recognising words.

3. **Operator:**

   > <!-- reply 2 -->
   >
   > > It needs a recognition model running in the browser
   >
   > what is "model" here? an actual neural net -- this can't be done programmatically?
   >
   > <!-- reply -->
   >
   > > while a misheard sound is a perfectly clear wrong sound.
   >
   > well embracing the glitch
   >
   > I suggest we try both modes with some actual speech of mine, we might have some here or [a private repository of the operator's] might have some (if not I'll record some)

   **Agent:** Tried both on two clips of the operator's Russian speech and sent a listening page. "Model" does mean a neural net; naming sounds by plain rules was tried too and the recogniser got nothing from it. On the clean clip, curves kept 11 of 47 words, and sounds by neural net kept 4 of 47 but more letters (55% against 42%), as a thick foreign accent. The noisy clip mostly defeats both, the net less so. Leaned towards curves for the cube: no download, any language, and the same curves drive a child, a buzzer or a whistle. Left the verdict to the operator's ears, and said that 20 seconds of English recorded indoors would be the fairest test of the sounds mode.

4. **Another Claude session, "0. Lead"** (a peer, not the operator) wrote that the operator asked it to set the order PRs merge to `main`, that nothing changes for this work, and that it wants one line before a PR opens here, with the parts of the cube it touches. It also asked that no cube backend migration be numbered 0014 or 0015, which vzakharov/vovazakharov.com#358 and vzakharov/vovazakharov.com#363 hold.

   **Agent:** Reported that to the operator and said it would do both (verbatim in Last agent turn).

The operator has not written since message 3. The session was parked by the cache keepalive's last wake.

## Intent

The operator wants players in the cube to talk to those near them in a voice made by the cube's own synthesizer, as weird as possible and hopefully still intelligible, and welcomes the glitches ("well embracing the glitch"). So far it is a hypothetical and an experiment: nobody has asked for it to be built.

## Decisions

- **Mode A, "curves":** mic → pitch, resonances and hiss → the synth's curves → the mouth. No net, any language.
- **Mode B, "sounds":** mic → the cube's own sounds, each with the speaker's pitch, length and loudness → curves → the mouth. "By net" names the sounds with a neural net, "by rules" picks the nearest entry in the cube's table.
- **The experiment drives the real mouth code** through a patched copy of `src/sound/shared/speech/utter.ts`, not a reimplementation, so what is heard is what the cube would play.
- **Mode A uses a lookup table, not a resonance tracker:** the nearest of every mouth shape's spectrum per frame, then a path looking 50 ms ahead. The tracker was shaky in noise.
- **The agent leans towards A.** The operator has not chosen.

## Errors and dead ends

- The first resonance tracker always fell back to neutral values. Burg's method with "a missing resonance is held" fixed that, tuned against Praat; on the noisy clip 40–50% of frames were still over 25% off in the first resonance.
- Lookup missed by 8.8 dB until it matched peaks only and gained nasal shapes, then 2.3 dB (clean clip).
- Sounds by plain rules came out as nothing recognisable (0 of 47 words, 6% of letters), even after stretching the speaker's range onto the table's. It was one quick attempt, not proof that rules cannot do it.
- Shell reads and writes of files are refused by a hook here: use `Read`/`Edit`/`Write`, or `BATCH_EDIT=1` in front of a deliberate batch.

What the results do and do not show:

- **Judge:** Whisper large-v3-turbo in Russian, one machine that guesses plausible Russian. The agent cannot hear, so the operator's ears are the real test. Repeat runs of A vary by a word.
- **Clean clip, words of 47 and letters:** A 10–11, 42%. A at 20 ms frames 9. A over-articulated 10. B by net 4, 55%. B by net on floor 16 2, 30%. B by rules 0, 6%. A as a whistle 0. A as a child, A as a buzzer and B on floor 30 were rendered and never judged.
- **Noisy clip:** 0 of 42 words for every version judged; in 7-second pieces only B by net gave recognisable fragments.
- **Tuned on what it is scored on:** A's settings were chosen on the same clean clip. One speaker, two clips, no English.
- **Speed and size:** the net is a 241 MB download and took 3.5 s for 22 s of audio on 4 CPU cores, fed the whole clip at once. Nothing was run live, in short pieces, or in a browser.
- **Rates:** B is about 9 sounds a second. A at 100 frames a second is roughly 0.8–0.9 KB a second, half that at 20 ms frames.

## State

- **Branch:** `claude/mic-through-cube-voice-o6rbyo`, renamed from the auto-created name before its first commit. It sits on `3cd63f65b`, behind `main`, and holds nothing but this directory. No PR, no plan file.
- **`src/` is untouched**, and `./scripts/vet.sh` was not run, since there is nothing for it to check.
- **The sound exists only in the parked session**: the listening page and two mp3s were sent to the operator in its chat, and the files are on its machine, which is reclaimed when idle.
- **Running or waiting:** nothing. No CI, no PR subscription, no scheduled check-in; the keepalive watcher has ended. This session published no artifact, so there are no watches.
- **Human-hour estimate:** booked in full on this session, as all of the work so far was done here.

## Pointers

- **The experiment's scripts:** `mic/` beside this file. To run them, copy the directory to `tmp/mic/`, rename `render.ts.txt` to `render.ts`, and replace the hard-coded scratchpad path (`SCRATCH` or `M` near the top of each, and in `try.sh`) with your own; `patch.py` finds the repo root only from `tmp/mic/`. Call the scratchpad directory `$M`; it needs `in/`, `out/` and `models/`. Then, from the repo root:
  1. `uv venv $M/venv` and install `numpy scipy onnxruntime faster-whisper huggingface_hub`, plus `matplotlib` for `look.py`.
  2. Into `$M/models/xlsr/`, from `https://huggingface.co/qnighy/wav2vec2-xlsr-53-espeak-cv-ft-ONNX/resolve/main/`: `vocab.json`, `config.json` and `onnx/model_q4.onnx`. The judge: `hf download deepdml/faster-whisper-large-v3-turbo-ct2 --local-dir $M/models/turbo`.
  3. A clip: `ffmpeg -ss <start> -t <seconds> -i <recording> -af "highpass=f=70,afftdn=nr=30:nf=-40:tn=1,afftdn=nr=12:nf=-50:tn=1" -ac 1 -ar 16000 $M/in/<clip>.wav`.
  4. `python3 tmp/mic/patch.py`, then with the venv's Python `logits.py <clip>` and `phones.py <clip>`, which writes mode A's curves as well as mode B's sounds.
  5. `python3 tmp/mic/final.py <clip>` renders every version; the venv's `judge.py $M/in/<clip>.wav $M/out/<clip>-<version>.f32 …` scores them; `python3 tmp/mic/page.py` builds the listening page, for the clips named in its `CLIPS`.
- **Which recordings and where they were cut:** the transcript, tool calls between 09:55 and 10:02 UTC on 2026-12-30. The operator's private repository was attached to the session read-only; a new session has to attach it again.
- **The synth:** `src/sound/shared/speech/` — `line.ts` (sounds), `track.ts` (curves), `utter.ts` (the mouth, and `settled`, which levels the whole line and so blocks live playback).
- **Voices and accents by floor:** `src/cube/features/voice/`.
- **The relay between players:** `src/cube-backend/entities/presence/model/rooms.ts` (`Rooms.tell`), `src/cube/shared/backend-protocol/presence.ts` (30 messages a second at most).
- **The cube's rules any version has to keep:** `src/cube/CLAUDE.md`.
- **The transcript:** https://claude.ai/code/session_01WLCYzwzqDsk6X99iG9Qbmo
- **The lead session:** `session_01WLCYzzCfftRqx9qqeiPViu`, reached with `send_message`.

## Next step

Wait for the operator. Their last request, "I suggest we try both modes with some actual speech of mine", is done, and what comes next is theirs: which mode they prefer once they have listened, and, if they feel like it, 20 seconds of English recorded indoors to test the sounds mode fairly. A new recording goes through the steps in Pointers.

If they ask for it to be built, that is a change to the cube: `/task`, and one line to the lead session before a PR opens.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
A session calling itself "0. Lead" says you've asked it to set the merge order. This experiment has no branch, so nothing changes here. If it ever becomes code, I'll tell that session before opening a PR, and I'll leave backend migrations 0014 and 0015 to [vzakharov/vovazakharov.com#358](https://github.com/vzakharov/vovazakharov.com/pull/358) and [vzakharov/vovazakharov.com#363](https://github.com/vzakharov/vovazakharov.com/pull/363).
```
