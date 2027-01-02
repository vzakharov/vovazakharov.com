// A round trip from bridge to fret and back. The two planes of motion have
// different losses and a small pitch split. Both drive the same pickup.
static float tap(const Rail *w, float delay) {
  int n = (int)delay;
  float t = delay - n;
  int i = w->head - n;
  const float *x = w->line;
  // Four-point Lagrange interpolation keeps the loss filter in control
  // of the high end when tension changes between integer lengths.
  return (
      x[(i + 1) & Mask] * (-t / 6) * (t - 1) * (t - 2) + x[i & Mask] * (.5f * (t + 1)) * (t - 1) * (t - 2) -
      x[(i - 1) & Mask] * (.5f * (t + 1)) * t * (t - 2) + x[(i - 2) & Mask] * ((t + 1) / 6) * t * (t - 1));
}
static void pluck(Synth *s, Voice *v) {
  const float vel = v->velocity, touch = s->param[Character], tone = s->param[Colour];
  float hand = random_bipolar(s), pitch = v->pitch;
  int lead = VOICE == Lead;
  int open = v->key >= 64   ? 64
             : v->key >= 59 ? 59
             : v->key >= 55 ? 55
             : v->key >= 50 ? 50
             : v->key >= 45 ? 45
                            : 40;
  float fret = exp2f(fmaxf(0, fminf(22, v->key - open)) / 12.f);
  float pick = (.115f + .098f * touch + .027f * hand) * fret;
  float pickup = (lead ? .214f : .066f) * fret;
  // The pickup is at a fixed distance from the bridge. The length in
  // samples depends on the string's propagation speed.
  float period = fminf(Mask - 150, fmaxf(12, s->rate / pitch));
  float bend = (lead ? .006f : 0) + .0032f * random_bipolar(s) + .005f * (touch - .5f);
  float palm = lead ? 0 : fminf(1, fmaxf(0, (.73f - vel) * 5));
  v->attack = 1 - env(lead ? .013 : .00044, s->rate);
  v->decay = env((lead ? 6.2 : 7.3) / (1 + 35 * palm), s->rate);
  v->release = env(lead ? .14 : .033, s->rate);
  v->amp = ((lead ? .030f : .044f) + .006f * hand) * vel * (1 - .41f * palm);
  if (!lead)
    v->amp *= fminf(1, .14f + 2.95f * fmaxf(0, vel - .44f));
  v->slack = vel * vel * ((lead ? .012f : .010f) + .003f * hand);
  v->recovery = env((lead ? .082 : .048) + .012 * hand, s->rate);
  v->rate = TAU * (5.4f + .74f * hand);
  v->depth = (lead ? .0103f : .0012f) * (.8f + .26f * hand);
  v->contact = .4f + .59f * vel + .25f * hand;
  v->z3 = env(.004 + .002 * hand, s->rate);
  for (int i = 0; i < 2; i++) {
    Rail *w = &v->rail[i];
    float n = period * (1 - bend + (i ? .00345f : -.001f));
    float dispersion = fmaxf(1, n * (lead ? .021f : .0145f) * (1 + .21f * hand));
    w->allpass = (1 - dispersion) / (1 + dispersion);
    w->delay = n - dispersion - 1;
    w->node = fminf(n - 3, fmaxf(2, n * pickup));
    w->loss =
        fminf(.24f, (.009f + .027f * (1 - vel) + .036f * (1 - tone) + .17f * palm) * (i ? .65f : 1.06f) *
                        (s->rate / 44100.) * (s->rate / 44100.) * n / s->rate * 110);
    w->gain = env(i ? 6.2 : 3.8, s->rate / n);
    float state = 0;
    float smooth = fminf(.94f, (4600 + 18100 * tone + 8700 * vel) / s->rate);
    // Initial travelling velocity is the slope of a displaced triangle.
    // The short irregularity at the edge represents the pick coming free.
    for (int j = (int)(n + 4); j > 0; j--) {
      float pos = j / n;
      float edge = pos < pick ? 1 - pick : -pick;
      edge += .45f * cosf(TAU * (pos - pick * .5f));
      float rough = (.11f + .19f * (fabsf(pos - pick) < .024f)) * random_bipolar(s);
      state += smooth * (edge + rough - state);
      w->line[(-j) & Mask] = state;
    }
  }
}
static float round_trip(Rail *w, float tension) {
  float arriving = tap(w, w->delay * tension);
  float pickup = arriving - tap(w, w->node);
  float filtered = w->last + w->loss * (arriving + w->older - 2 * w->last);
  w->older = w->last;
  w->last = arriving;
  float x = w->allpass * filtered + w->memory;
  w->memory = filtered - w->allpass * x;
  w->line[w->head] = w->gain * x;
  w->head = (w->head + 1) & Mask;
  return pickup;
}
static float electric(Synth *s, Voice *v) {
  float t = v->age;
  float depth = fminf(1, fmaxf(0, (t - .062f) * 5));
  float tension = 1 - v->slack + depth * v->depth * sinf(t * v->rate + .42f * sinf(7 * t));
  v->slack *= v->recovery;
  float x = round_trip(&v->rail[0], tension) + .46f * round_trip(&v->rail[1], tension);
  float noise = random_bipolar(s);
  v->z1 += fminf(.9f, 26000 / s->rate) * (noise - v->z1);
  v->z2 += fminf(.9f, 8300 / s->rate) * (noise - v->z2);
  float scrape = v->contact * ((VOICE == Lead ? .005f : .024f) + .43f * v->sweep) * (v->z1 - v->z2);
  v->sweep *= v->z3;
  float excite = x + scrape + .17f * fmaxf(0, x - .64f);
  v->z4 += fminf(.9f, 23500 / s->rate) * (excite - v->z4);
  return 3.2f * v->z4;
}
