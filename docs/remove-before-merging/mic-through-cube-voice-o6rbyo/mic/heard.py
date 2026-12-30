"""What the repo's own Russian recognizer hears in each file, as text: `heard.py <out.json> <media>…`."""
import json
import sys
from pathlib import Path

sys.path.insert(0, "src/kernel/scripts")
from lib.ears import GIGAAM, decode, hear

out = {}
for media in sys.argv[2:]:
    said = hear(decode(Path(media)), GIGAAM, "ru", [], 0.5)
    words = said["results"]["channels"][0]["alternatives"][0]["words"]
    out[Path(media).stem] = words
    print(Path(media).stem, len(words), " ".join(w.get("punctuated_word", w["word"]) for w in words))
Path(sys.argv[1]).write_text(json.dumps(out, ensure_ascii=False))
