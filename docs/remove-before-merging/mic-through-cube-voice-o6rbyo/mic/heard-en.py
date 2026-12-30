"""What Whisper hears in a clip, words timed: `heard-en.py <clip> <name> <out.json>`."""
import json
import sys

import numpy as np

from faster_whisper import WhisperModel

clip, name, out = sys.argv[1:]
model = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=2)
said, info = model.transcribe(np.fromfile(clip, np.float32), beam_size=5, word_timestamps=True)
words = [{"word": w.word.strip(), "start": w.start, "end": w.end, "p": round(w.probability, 2)} for s in said for w in s.words]
json.dump({name: words}, open(out, "w"), ensure_ascii=False)
print(info.language, round(info.language_probability, 2), [(w["word"], round(w["start"], 2), round(w["end"], 2), w["p"]) for w in words])
