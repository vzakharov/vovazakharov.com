#include "Horizons.h"
#include "Strings.h"
#include "Percussion.h"

static float lowpass(float *state, float x, float coeff) {
  *state += coeff * (x - *state);
  return *state;
}
static void setup_pole(Pole *p, double freq, double q, double sr) {
  double g = tan(.5 * TAU * fmin(.42, freq / sr));
  p->a = 1. / (1 + g * (g + 1 / q));
  p->b = g * p->a;
  p->c = g * p->b;
}
static float svf(Pole *p, float x) {
  float t = x - p->low;
  float b = p->a * p->band + p->b * t, lo = p->low + p->b * p->band + p->c * t;
  p->band = 2 * b - p->band;
  p->low = 2 * lo - p->low;
  return lo;
}
void change(Synth *s, int id, double value) {
  if (id < 0 || id >= NPARAM || !isfinite(value))
    return;
  s->param[id] = fmax(0, fmin(1, value));
  if (id == Colour && FX) {
    for (int i = 0; i < 2; i++) {
      Pole *p = s->cabinet[i];
      setup_pole(&p[0], 148, .65, s->rate);
      setup_pole(&p[1], (i ? 551 : 578), .77, s->rate);
      setup_pole(&p[2], (i ? 1580 : 1370) + 1580 * value, 1.12, s->rate);
      setup_pole(&p[3], (i ? 3180 : 3460) + 2800 * value, .66, s->rate);
      setup_pole(&p[4], (i ? 2700 : 3000) + 670 * value, .92, s->rate);
      setup_pole(&p[5], (i ? 4800 : 4600) + 1700 * value, .70, s->rate);
      setup_pole(&p[6], (i ? 600 : 710), .87, s->rate);
      setup_pole(&p[7], (i ? 2070 : 2380), .81, s->rate);
      setup_pole(&p[8], i ? 302 : 325, .82, s->rate);
      setup_pole(&p[9], i ? 2460 : 2610, 2.45, s->rate);
      setup_pole(&p[10], i ? 4580 : 4380, 1.65, s->rate);
      setup_pole(&p[11], i ? 655 : 625, 1.35, s->rate);
      setup_pole(&p[12], i ? 1430 : 1380, 1.24, s->rate);
      setup_pole(&p[13], i ? 3640 : 3950, 1.35, s->rate);
      setup_pole(&p[14], i ? 347 : 324, 2.1, s->rate);
      setup_pole(&p[15], i ? 830 : 760, 1.65, s->rate);
      setup_pole(&p[16], i ? 2480 : 2300, 2.15, s->rate);
      setup_pole(&p[17], i ? 4390 : 4080, 1.4, s->rate);
    }
  }
}
void start(Synth *s, double rate, const double *values) {
  memset(s, 0, sizeof(*s));
  s->rate = rate;
  for (int j = 0; j < 6; j++)
    s->dispersion[j] = exp(-TAU * (164. + 126. * j * j) / rate);
  s->noise = 0x70b17241u + 37 * VOICE;
  const double delay[] = {.0293, .0377, .0437, .0569};
  for (int i = 0; i < 4; i++)
    s->lengths[i] = fmin(rate * delay[i], Ring - 1);
  for (int i = 0; i < NPARAM; i++)
    change(s, i, values[i]);
}
void note_off(Synth *s, int ch, int key, int id) {
  if (VOICE == Kit)
    return;
  for (int i = 0; i < Notes; i++) {
    Voice *v = s->notes + i;
    if (v->active && v->key == key && ch == v->channel && (id < 0 || v->id < 0 || v->id == id))
      v->releasing = 1;
  }
}
void note_on(Synth *s, int ch, int key, int id, float vel, float tuning) {
  if (key < 0 || key > 127 || !isfinite(vel) || !isfinite(tuning))
    return;
  if (vel <= 0) {
    note_off(s, ch, key, id);
    return;
  }
  if (VOICE == Kit && !(key >= 36 && key <= 51) && key != 57)
    return;
  int slot = 0, strings = 0;
  float minimum = 1e8;
  for (int i = 0; i < Notes; i++) {
    Voice *v = &s->notes[i];
    float weight = v->active ? fabsf(v->amp) * (v->releasing ? .5f : 1) : 0;
    if (weight < minimum) {
      minimum = weight;
      slot = i;
    }
    if (!v->active)
      continue;
    if (!v->releasing && v->age == 0 && v->channel == ch)
      strings++;
    int choke = VOICE == Kit && (key == 42 || key == 44) && v->key == 46;
    if (choke || VOICE == Bass || (VOICE != Kit && v->key == key && v->channel == ch)) {
      v->releasing = 1;
      v->release = env(VOICE == Keys ? .058 : .009, s->rate);
    }
  }
  Voice *v = &s->notes[slot];
  memset(v, 0, sizeof(*v));
  v->key = key;
  v->id = id;
  v->channel = ch;
  v->active = 1;
  v->velocity = fminf(1, vel);
  v->sweep = 1;
  v->pitch = 440 * exp2((key - 69 + .01 * tuning) / 12.);
  float pan = .11 * random_bipolar(s);
  if (VOICE <= Bass)
    pan = 0;
  if (VOICE == Kit) {
    pan = (key == 49 ? -.49 : key == 57 ? .5 : key == 46 || key == 42 ? -.25 : 0);
    if (key >= 41 && key <= 50 && !cymbal(key))
      pan = (45.5 - key) * .096;
    strike(s, v);
  } else {
    if (VOICE == Air || VOICE == Keys)
      pan += fmax(-.38, fmin(.38, (key - 62) * .014));
    v->z3 = env(.006, s->rate);
    if (VOICE <= Lead && strings) {
      // One pick crossing the strings. Count only notes started on this sample.
      double spacing = .0019 + .0064 * (1 - v->velocity) + .00072 * random_bipolar(s);
      v->wait = (int)(s->rate * spacing * fmin(5, strings));
    }
    excite(s, v);
  }
  v->decay = powf(v->decay, exp2f(2 - 4 * s->param[Room]));
  v->left = sqrtf(1 - pan);
  v->right = sqrtf(1 + pan);
}
void sample(Synth *s, float *l, float *r) {
  float left = 0, right = 0;
  for (int i = 0; i < Notes; i++) {
    Voice *v = &s->notes[i];
    if (!v->active)
      continue;
    v->age += 1. / s->rate;
    if (v->wait > 0) {
      if (v->releasing)
        v->active = 0;
      v->wait--;
      continue;
    }
    float x = VOICE == Kit ? kit_sample(s, v) : string_sample(s, v);
    v->gate += v->attack * (1 - v->gate);
    v->amp *= v->releasing ? v->release : v->decay;
    if (v->amp < .000003f) {
      v->active = 0;
      continue;
    }
    x *= v->amp * v->gate;
    left += x * v->left;
    right += x * v->right;
  }
  *l = left * 2 * s->param[Level];
  *r = right * 2 * s->param[Level];
}
#include "Effects.h"
