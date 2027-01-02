// Performance-independent synthesis. The only musical input is note on/off.
#pragma once
#include <math.h>
#include <stdint.h>
#include <string.h>
#define TAU 6.283185307179586
enum { Clean, Drive, Lead, Bass, Kit, Keys, Air, Glass, Iron, Solo, BassAmp, Space };
enum { Level, Colour, Character, Room, NPARAM };
enum { Notes = 32, Modes = 48, Ring = 32768, Travel = 512 };

typedef struct {
  float re, im, cosine, sine;
} Mode;
enum { Mask = 4095 };
typedef struct {
  float line[VOICE == Drive || VOICE == Lead ? Mask + 1 : 1], delay, node, allpass, loss, gain, last, older,
      memory;
  int head;
} Rail;
typedef struct {
  // An individual note uses either waveguides or a bank of modes.
  union {
    Rail rail[2];
    Mode m[Modes];
  };
  int key, active, channel, id, releasing, count;
  double age, pitch, phase;
  float amp, attack, decay, release, gate, left, right, velocity, sweep;
  float z1, z2, z3, z4;
  int wait, initialWait, head;
  float wire[4], string[Travel], slack, recovery, rate, depth, contact;
} Voice;
typedef struct {
  float low, band, a, b, c;
} Pole;
typedef struct {
  double rate;
  float param[NPARAM];
  double mod;
  float dry[Ring], line[4][Ring], feedback[4];
  int lengths[4], counter;
  uint32_t noise;
  float ampState[2][6];
  Pole cabinet[2][15];
  Voice notes[Notes];
} Synth;
static inline float square(float x) { return x * x; }
static inline float random_bipolar(Synth *s) {
  uint32_t x = s->noise;
  x ^= x << 13;
  x ^= x >> 17;
  x ^= x << 5;
  s->noise = x;
  return (float)(int32_t)x * (1.f / 2147483648.f);
}
static inline float env(double seconds, double rate) { return exp(-1. / (rate * seconds)); }
static inline void add_mode(Synth *s, Voice *v, double f, double phase, float amplitude, double seconds) {
  if (v->count == Modes || f >= .46 * s->rate || fabs(amplitude) < .00001)
    return;
  Mode *m = &v->m[v->count++];
  double step = TAU * f / s->rate;
  double loss = exp(-1. / (s->rate * seconds));
  *m = (Mode){amplitude * cos(phase), amplitude * sin(phase), loss * cos(step), loss * sin(step)};
}
static inline float tick_modes(Voice *v) {
  float out = 0;
  for (int j = 0; j < v->count; j++) {
    Mode *m = &v->m[j];
    out += m->im;
    float re = m->re * m->cosine - m->im * m->sine;
    m->im = m->im * m->cosine + m->re * m->sine;
    m->re = re;
  }
  return out;
}
void start(Synth *s, double rate, const double *values);
void change(Synth *s, int id, double value);
void note_on(Synth *s, int channel, int key, int id, float velocity, float tuning);
void note_off(Synth *s, int channel, int key, int id);
void sample(Synth *s, float *l, float *r);

#define FX (VOICE >= Glass)
void effect(Synth *s, float *l, float *r);
