"""The neural net's reading of each named clip: `<clip>-logits.npy`, which
phones.py turns into the cube's sounds."""

import json
import sys

import numpy as np
import onnxruntime as ort
from scipy.io import wavfile

M = "/tmp/claude-0/s/233858509174/scratchpad/mic"
names = {i: token for token, i in json.load(open(f"{M}/models/xlsr/vocab.json")).items()}
net = ort.InferenceSession(f"{M}/models/xlsr/model_q4.onnx", providers=["CPUExecutionProvider"])
for clip in sys.argv[1:]:
    audio = wavfile.read(f"{M}/in/{clip}.wav")[1].astype(np.float32)
    audio = (audio - audio.mean()) / audio.std()
    logits = net.run(None, {net.get_inputs()[0].name: audio[None]})[0][0]
    np.save(f"{M}/{clip}-logits.npy", logits)
    best = logits.argmax(1)
    heard = [names[i] for n, i in enumerate(best) if n == 0 or i != best[n - 1]]
    print(clip, logits.shape, " ".join(t for t in heard if not t.startswith("<")))
