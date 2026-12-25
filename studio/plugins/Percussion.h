static int cymbal(int key) {
  return key == 42 || key == 44 || key == 46 || key == 49 || key == 51 || key == 57;
}
static void strike(Synth *s, Voice *v) {
  int key = v->key;
  float human = 1 + .016f * random_bipolar(s), size = .89f + .22f * s->param[Character];
  float duration = .1, amp = .31;
  v->attack = 1 - env(.00038, s->rate);
  v->release = env(.019, s->rate);
  v->sweep = 1;
  if (key == 36) {
    v->pitch = 46.5 * human;
    duration = .108 * size;
    amp = .485;
    v->attack = 1 - env(.0033, s->rate);
    v->contact = .91f + .19f * random_bipolar(s);
    add_mode(s, v, 730 * human, .12, .06, .005);
    add_mode(s, v, 4230 * human, .43, .23, .008);
    add_mode(s, v, 118 * human, .04, .21, .018);
    add_mode(s, v, 321 * human, .2, .14, .006);
    add_mode(s, v, 1780 * human, .46, .072, .008);
  } else if (key == 37) {
    v->pitch = (59 + 11 * random_bipolar(s)) * human;
    duration = .078;
    amp = .395;
    add_mode(s, v, 1270 * human, .42, .124, .025);
    add_mode(s, v, 773 * human, .22, .12, .02);
    add_mode(s, v, 132 * human, .21, .24, .055);
  } else if (key == 38 || key == 39 || key == 40) {
    v->pitch = (key == 38 ? 201 : 232) * human;
    amp = key == 39 ? .41 : .43;
    if (key != 39) {
      v->slack = 1.f;
      v->recovery = env(.0036, s->rate);
    }
    v->contact = .81f + .25f * random_bipolar(s);
    add_mode(s, v, 282 * human, .15, .24, .085);
    add_mode(s, v, 915 * human, .57, .09, .043);
    duration = .120 * size;
    add_mode(s, v, 331 * human, .23, .32, .030);
    add_mode(s, v, 443 * human, .33, .51, .015);
    add_mode(s, v, 521 * human, .16, .53, .008);
    add_mode(s, v, 745 * human, .49, .28, .006);
    add_mode(s, v, 1600 * human, .32, .22, .011);
    add_mode(s, v, 369 * human, .33, .18, .056);
    add_mode(s, v, 686 * human, .97, .35, .010);
    add_mode(s, v, 1096 * human, .93, .26, .008);
    add_mode(s, v, 2169 * human, .43, .21, .006);
  } else if (cymbal(key)) {
    int hat = key == 42 || key == 44;
    v->pitch = 0;
    duration = (hat ? .063 : key == 46 ? .514 : key == 51 ? .535 : .921) * size;
    amp = (hat ? .17 : key == 46 ? .267 : key == 51 ? .207 : .22);
    const double resonances[] = {2613, 3236, 3991, 4345, 5015, 5829, 6037, 6441, 7179, 7883, 8657, 9539};
    for (int h = 0; h < 36; h++) {
      double f = resonances[h % 12] * (1. + .105 * random_bipolar(s));
      if (key == 57)
        f *= .872;
      if (key == 42 || key == 46)
        f *= 1.24;
      add_mode(s, v, f, TAU * random_bipolar(s), .038 + .012 * random_bipolar(s),
               duration * (1.9 + random_bipolar(s)));
    }
    if (key == 51)
      add_mode(s, v, 2511 * human, .11, .21, .165);
  } else {
    v->pitch = 76 * pow(2., (key - 43) / 5.) * human;
    amp = .409;
    duration = .114 * size;
    if (key == 41) {
      // Loose floor tom. The lower head rings after the batter has
      // stopped moving. A second strike damps the old resonance.
      v->slack = 1;
      v->recovery = env(.64 * size, s->rate);
      v->pitch = 43.1 * human;
      duration = 1.5 * size;
      amp = .51;
    }
    add_mode(s, v, v->pitch * 1.52, .62, .39, .087);
    add_mode(s, v, v->pitch * 2.15, .84, .194, .054);
    add_mode(s, v, v->pitch * 2.89, .38, .16, .029);
  }
  v->z3 = env(key == 36 ? .0065 : .017, s->rate);
  v->amp = amp * powf(v->velocity, 1.52f);
  v->decay = env(duration, s->rate);
}
static float kit_sample(Synth *s, Voice *v) {
  int k = v->key;
  float noise = random_bipolar(s);
  float snap = v->sweep;
  v->sweep *= v->z3;
  float shell = tick_modes(v);
  float tone = .58f + .84f * s->param[Colour];
  float speed = 44100. / s->rate;
  if (cymbal(k)) {
    float prior = v->z1;
    v->z1 += fminf(.98f, .48f * speed) * (noise - v->z1);
    float hiss = noise - prior;
    v->z2 += fminf(.99f, .72f * speed) * (hiss - v->z2);
    v->phase += TAU * (6.2 + 2.6 * v->velocity) / s->rate;
    float shimmer = .93f + .12f * sinf(v->phase) + .051f * sinf(v->phase * .43f);
    float band = v->z2 - v->pitch;
    v->pitch += fminf(.86f, .29f * speed) * (v->z2 - v->pitch);
    float wash = .85f * band + .76f * v->z2;
    v->z4 += fminf(.98f, .54f * speed) * (wash - v->z4);
    // Fast strike, followed by slower flexing of the metal. The initial
    // inharmonic modes disperse into the longer and softer wash.
    float metal = (.57f + .81f * snap) * shell + 1.79f * v->z4 * tone;
    v->wire[0] += fminf(.98f, .67f * speed) * (metal - v->wire[0]);
    v->wire[1] += fminf(.95f, .38f * speed) * (v->wire[0] - v->wire[1]);
    v->wire[2] += fminf(.98f, .61f * speed) * (v->wire[0] - v->wire[1] - v->wire[2]);
    float rise = .92f - .51f * snap + .67f * snap * snap * snap;
    v->wire[3] += fminf(.98f, .52f * speed) * (v->wire[2] - v->wire[3]);
    return (1.59f * v->wire[2] - .59f * v->wire[3]) * rise * shimmer;
  }
  v->z1 += fminf(.96f, .71f * speed) * (noise - v->z1);
  v->z2 += fminf(.95f, .125f * speed) * (noise - v->z2);
  float body = v->pitch;
  float wire = v->z1 - v->z2;
  float noiseAmp = .45;
  if (k == 36)
    body += 60 * snap + 44 * sqrtf(snap);
  else if (k == 41) {
    body += 15 * v->slack + 27 * snap;
    v->slack *= v->recovery;
  } else if (k == 38 || k == 40)
    body += 31 * v->slack;
  else
    body *= 1 + .34 * snap;
  v->phase += TAU * body / s->rate;
  float resonance = sin(v->phase);
  if (k == 36) {
    // The beater lands before the low head reaches full excursion.
    float beater = wire - v->wire[0];
    v->wire[0] += fminf(.96f, .47f * speed) * beater;
    v->wire[1] += fminf(.94f, .62f * speed) * (beater - v->wire[1]);
    return (.98f * resonance + shell + v->contact * 2.26f * tone * sqrtf(snap) * v->wire[1]) *
           (1.f + .18f * snap - .88f * fmaxf(0, 1 - v->sweep) * fminf(1, fmaxf(0, (v->age - .091) * 10)));
  }
  if (k == 41)
    return (.84f * resonance + 1.29f * shell + (1.4f * wire + v->z2) * snap);
  if (k == 39) {
    float t = v->age;
    float clap = t < .028 ? (.6 + .4 * cos(762 * t)) : .78 * exp(-14 * (t - .028));
    v->z4 += fminf(.91f, .40f * speed) * (v->z1 - v->z4);
    return ((v->z4 - v->z2) * 2.22f + .36f * v->z1 + shell * .48f) * clap;
  }
  if (k == 37) {
    v->z4 += fminf(.86f, .22f * speed) * (v->z2 - v->z4);
    return .45f * resonance + .84f * shell + 2.11f * (v->z2 - v->z4) + snap * .17f * wire;
  }
  if (k == 38 || k == 40) {
    float strike = v->slack;
    v->slack *= v->recovery;
    float top = 1.69f * resonance * (1 - strike) * powf(snap, .59f);
    // Let the lower head excite the wires after the initial stick contact.
    float tension = fabsf(shell + top);
    v->z4 += fminf(.96f, .39f * speed) * (wire - v->z4);
    float rattle = (.29f + .59f * tension) * (1 - snap * snap) * v->contact;
    // The stick and shell die away much faster than the snare wires.
    float skin = .85f * shell + 2.1f * strike * v->z2;
    v->wire[0] += fminf(.98f, .7f * speed) * (wire - v->wire[0]);
    v->wire[1] += fminf(.96f, .28f * speed) * (v->wire[0] - v->wire[1]);
    float snares = v->wire[0] - v->wire[1] + .23f * v->z4;
    // More of the snare wires touch the head on a harder stroke. Their
    // short bursts carry the upper spectrum of the initial crack.
    float force = square(v->velocity);
    v->wire[2] += fminf(.98f, (.31f + .55f * force) * speed) * (snares - v->wire[2]);
    float mix = (.20f + 3.73f * strike + 1.36f * rattle) * (.28f + force);
    return 1.64f * tanhf((top + skin + mix * tone * v->wire[2]) / 1.63f);
  }
  return .87f * resonance + shell + noiseAmp * wire * snap;
}
