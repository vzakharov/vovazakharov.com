// Run one of Studio's instrument or insert cores without a DAW or the VST SDK.
// Native-endian binary protocol shared only with engine.py on the same host.
#include <stdio.h>
#include <stdlib.h>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif
#include "../plugins/Horizons.h"

int main(void) {
#ifdef _WIN32
  _setmode(_fileno(stdin), _O_BINARY);
  _setmode(_fileno(stdout), _O_BINARY);
#endif
  double params[NPARAM];
  int32_t sr, frames, count;
  if (fread(params, sizeof(params), 1, stdin) != 1 ||
      fread(&sr, 4, 1, stdin) != 1 || fread(&frames, 4, 1, stdin) != 1 ||
      fread(&count, 4, 1, stdin) != 1 || sr != 44100 || count < 0 || frames < 1)
    return 1;

  Synth *s = calloc(1, sizeof(*s));
  int32_t (*events)[3] = calloc((size_t)count + 1, sizeof(*events));
  if (!s || !events ||
      fread(events, sizeof(*events), count, stdin) != (size_t)count)
    return 1;
  start(s, sr, params);
  int pos = 0;
  float block[4096][2];
  for (int base = 0; base < frames;) {
    int n = frames - base < 4096 ? frames - base : 4096;
    if (FX && fread(block, sizeof(*block), n, stdin) != (size_t)n)
      return 1;
    for (int j = 0; j < n; ++j) {
      while (pos < count && events[pos][0] <= base + j) {
        int key = events[pos][1], v = events[pos][2];
        // A negative key marks a silent voice. Keep advancing its state so
        // replacement cymbals leave every other drum's performance intact.
        int silent = key < 0;
        if (silent)
          key = -(key + 1);
        if (v) {
          note_on(s, 0, key, -1, v / 127.f, 0);
          if (silent)
            for (int i = 0; i < Notes; ++i) {
              Voice *voice = &s->notes[i];
              if (voice->active && voice->key == key && voice->age == 0)
                voice->left = voice->right = 0;
            }
        } else
          note_off(s, 0, key, -1);
        ++pos;
      }
      if (FX)
        effect(s, block[j], block[j] + 1);
      else
        sample(s, block[j], block[j] + 1);
    }
    if (fwrite(block, sizeof(*block), n, stdout) != (size_t)n)
      return 1;
    base += n;
  }
  free(events);
  free(s);
  return fflush(stdout) == 0 ? 0 : 1;
}
