#include "Horizons.h"
#include "Strings.h"
#include "Waveguide.h"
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
      double axis = (i ? .964 : 1.032) * (.90 + .20 * value);
      setup_pole(p, 146, .66, s->rate);
      setup_pole(p + 1, 960, .62, s->rate);
      setup_pole(p + 2, 88, .75, s->rate);
      setup_pole(p + 3, 119 * axis, 1.56, s->rate);
      setup_pole(p + 4, 278 * axis, 1.9, s->rate);
      setup_pole(p + 5, 561 * axis, 1.33, s->rate);
      setup_pole(p + 6, 1050 * axis, 1.6, s->rate);
      setup_pole(p + 7, 1520 * axis, 2.1, s->rate);
      setup_pole(p + 8, 2430 * axis, 2.5, s->rate);
      setup_pole(p + 9, 3220 * axis, 3.2, s->rate);
      setup_pole(p + 10, 3960 * axis, 2.1, s->rate);
      setup_pole(p + 11, 5050 * axis, 2.3, s->rate);
      setup_pole(p + 12, (3970 + 2290 * value) * axis, .77, s->rate);
      setup_pole(p + 14, (1070 + 2690 * value) * axis, .76, s->rate);
      setup_pole(p + 13, 5890 * axis, .74, s->rate);
      if (VOICE == Glass) {
        setup_pole(p + 3, 405 * axis, .96, s->rate);
        setup_pole(p + 4, 1560 * axis, .77, s->rate);
      }
    }
  }
}
void start(Synth *s, double rate, const double *values) {
  memset(s, 0, sizeof(*s));
  s->rate = rate;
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
static void attack_note(Synth *s, int ch, int key, int id, float vel, float tuning, int player) {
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
    if (!v->releasing && v->age == 0 && v->channel == ch && v->wait == v->initialWait)
      strings++;
    int choke = VOICE == Kit && (((key == 42 || key == 44) && v->key == 46) || (key == 41 && v->key == 41));
    if (choke || VOICE == Bass || (VOICE != Kit && v->key == key && v->channel == ch && player == 0)) {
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
  if (VOICE == Air && s->param[Colour] > .5f) {
    pan += player ? .76f : -.76f;
    if (player)
      v->wait = (int)(s->rate * (.031f + .014f * random_bipolar(s)));
  }
  if (VOICE <= Bass)
    pan = 0;
  if (VOICE == Kit) {
    pan = (key == 49 ? -.49 : key == 57 ? .5 : key == 46 || key == 42 ? -.25 : 0);
    if (key >= 41 && key <= 50 && !cymbal(key))
      pan = (45.5 - key) * .096;
    strike(s, v);
  } else {
    if (VOICE == Air || VOICE == Keys)
      pan = fmax(-.98, fmin(.98, pan + (key - 62) * .008));
    v->z3 = env(.006, s->rate);
    if (VOICE <= Lead && strings) {
      // One pick crossing the strings. Count only notes started on this sample.
      double spacing = .0019 + .0064 * (1 - v->velocity) + .00072 * random_bipolar(s);
      v->wait = (int)(s->rate * spacing * fmin(5, strings));
    }
    if (VOICE == Drive || VOICE == Lead)
      pluck(s, v);
    else
      excite(s, v);
  }
  v->initialWait = v->wait;
  v->decay = powf(v->decay, exp2f(2 - 4 * s->param[Room]));
  v->left = sqrtf(1 - pan);
  v->right = sqrtf(1 + pan);
}
void note_on(Synth *s, int ch, int key, int id, float vel, float tuning) {
  attack_note(s, ch, key, id, vel, tuning, 0);
  // A second desk enters with a slightly different tuning and bow stroke.
  if (VOICE == Air && s->param[Colour] > .5f && vel > 0)
    attack_note(s, ch, key, id, vel, tuning + 7.5f, 1);
}
void sample(Synth *s, float *l, float *r) {
  float left = 0, right = 0;
  for (int i = 0; i < Notes; i++) {
    Voice *v = &s->notes[i];
    if (!v->active)
      continue;
    if (v->wait > 0) {
      if (v->releasing)
        v->active = 0;
      v->wait--;
      continue;
    }
    v->age += 1. / s->rate;
    float x = VOICE == Kit                        ? kit_sample(s, v)
              : (VOICE == Drive || VOICE == Lead) ? electric(s, v)
                                                  : string_sample(s, v);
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
