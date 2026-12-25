// Rounded average attack spectra by register, measured on the exposed guitar.
// The same pickup model plays any pitch. There are no recorded note samples.
static const float pickups[][12] = {
    {32, 41, 3, 7, 9, 10, 9, 9, 2, 2, 3, 16},    {10, 15, 15, 3, 3, 8, 24, 12, 8, 4, 3, 2},
    {11, 18, 14, 6, 9, 17, 17, 9, 5, 3, 2, 1},   {16, 24, 6, 15, 5, 6, 26, 8, 4, 3, 3, 1},
    {10, 25, 21, 9, 4, 6, 25, 9, 3, 7, 13, 2},   {10, 23, 18, 2, 5, 30, 20, 5, 9, 6, 1, 1},
    {24, 34, 16, 6, 18, 30, 11, 15, 5, 1, 1, 1}, {14, 23, 9, 8, 15, 14, 6, 10, 2, 1, 1, 1},
    {45, 30, 7, 5, 29, 10, 6, 3, 1, 1, 1, 1}};
static const int frets[] = {55, 59, 62, 64, 65, 67, 69, 71, 72};
static float pickup(int key, int h) {
  if (h > 12)
    return 0.015f * expf(-.23f * (h - 12));
  int k = 0;
  while (k < 8 && 2 * key > frets[k] + frets[k + 1])
    k++;
  return pickups[k][h - 1] * .030f;
}
static void excite(Synth *s, Voice *v) {
  double f = v->pitch;
  float velocity = v->velocity;
  float tone = s->param[Colour], shape = s->param[Character];
  float jitter = random_bipolar(s);
  double attack = .00061, release = .104, life = 1.85;
  float amp = .081f;
  double stretch = .000061;
  int partials = 20;
  if (VOICE <= Bass) {
    // A hard attack temporarily raises the string tension. As the string
    // settles, the propagation time approaches its steady value.
    double relax = .036 + .009 * jitter;
    double stretch0 = (VOICE == Bass ? .003 : VOICE == Clean ? .0037 : .0082);
    v->slack = s->rate * relax * stretch0 * velocity * velocity * (1 + .26 * jitter);
    v->recovery = env(relax, s->rate);
    v->rate = TAU * (5.17 + .53 * jitter);
    v->depth = s->rate * (VOICE == Lead ? .000128 : .000012) * (1 + .24 * jitter);
    v->contact = .65f + .44f * velocity + .24f * random_bipolar(s);
    v->z3 = env(.0048 + .0018 * jitter, s->rate);
  }
  if (VOICE == Drive || VOICE == Lead) {
    attack = .00065;
    release = VOICE == Drive ? .016 : .068;
    life = VOICE == Drive ? 2.45 : 3.60;
    amp = .143f;
    if (VOICE == Drive) {
      float damp = fminf(1, fmaxf(0.f, (.86f - velocity) * 3.15f));
      life = 3.12 / (1 + 21 * damp * damp);
      tone -= .35f * damp;
      amp *= 1.f - .62f * damp;
    }
    partials = 36;
    stretch = .000014;
  } else if (VOICE == Bass) {
    amp = .207;
    life = (v->key == 33 && velocity < .70) ? 22 : 9.7;
    attack = .0029;
    release = .016;
    partials = 20;
    stretch = .000015;
  } else if (VOICE == Keys) {
    amp = .128;
    life = .66;
    attack = .0029;
    release = .274;
    stretch = .00024;
  } else if (VOICE == Air) {
    amp = .094;
    life = 12;
    attack = .019 + .19 * (1 - shape);
    release = .23;
    stretch = .000005;
  }
  v->attack = 1 - env(attack, s->rate);
  v->decay = env(life, s->rate);
  v->release = env(release, s->rate);
  v->amp = amp * powf(velocity, 1.26f);
  double pick = (.119 + .094 * shape + .022 * jitter) * TAU / 2;
  for (int h = 1; h <= partials; h++) {
    double freq = f * h * sqrt(1. + stretch * (h * h - 1));
    float brightness = exp(-(.073 * (1 - velocity) + .115 * (.5 - tone)) * (h - 1));
    float level = sin(pick * h) * sin(.43 * h) / pow(h, 1.18) * 2.34;
    double sustain = 1. / (.025 + .039 * h + .0055 * h * h);
    double phase = .06 * h * jitter;
    if (VOICE == Clean) {
      level = pickup(v->key, h) * (.94 + .14 * sin(pick * h) + .10 * random_bipolar(s));
      sustain = 1. / (.14 + .057 * h + .017 * h * h);
      phase += .45 * h + 1.6 * sin(.82 * h);
      if (freq > 4360)
        level *= .56;
      else if (freq > 3300)
        level *= 1.24;
    } else if (VOICE == Bass) {
      const float low[] = {.29, 1, .255, .079, .04, .031, .013, .010};
      const float mid[] = {1, .48, .14, .08, .043, .033, .021, .015};
      level = h <= 8 ? (v->key < 31 ? low : mid)[h - 1] : .025 * pow(.76, h - 9);
      if (h >= 3)
        level *= .49 + shape;
      if (h == 2 && v->key == 33)
        level *= 1.52;

      sustain = 1. / (.017 * h + .0011 * h * h);
      phase += 1.08 * h + .32 * h * h;
    } else if (VOICE == Keys) {
      level = pow(.435, h - 1) / sqrt(h);
      sustain = 1. / (.12 * h * h);
      phase += .61 * h;
    } else if (VOICE == Air) {
      float warmth = powf(1 - tone, 3);
      level = exp(-(.073f + .94f * warmth) * (h - 1)) / (h % 2 ? pow(h, .67) : pow(h, .82));
      if (v->key > 76)
        level *= .54f;
      sustain = 24.;
      phase += TAU * random_bipolar(s);
    } else {
      // As the player frets higher the pickup covers more of a wavelength.
      double position = .47 * pow(f / 146.83, .23) + .032 * jitter;
      level = sin(pick * h * .87) * sin(position * h) * 1.28 / pow(h, .92);
      if (h == 1)
        level += .47;
      if (h == 2)
        level += .035;
      if (h > 8)
        level *= 1.65;
      sustain = 1. / (.045 + .018 * h + .0021 * h * h);
      phase += .95 * h + .007 * h * h * (1 + 3 * jitter) + .66 * random_bipolar(s);
    }
    level *= brightness;
    // Beating between transverse modes and slight bridge detuning.
    float split = VOICE == Air     ? .0035f
                  : VOICE == Keys  ? .0015f
                  : VOICE == Drive ? .0029f
                  : VOICE == Clean ? .00185f
                                   : .0018f;
    double drift = 1. + (VOICE == Drive || VOICE == Lead ? .0024 : .00166) * jitter - .28 * split;
    add_mode(s, v, freq * drift, phase, level * .77, sustain);
    if (h <= 12 && VOICE != Bass)
      add_mode(s, v, freq * (drift + split), phase + .55, level * .33, sustain * .86);
  }
}
static float bridge(Voice *v, float x) {
  float weight = fminf(1, fmaxf(0, (v->age - .105) * 4.1));
  float swing = weight * sinf(v->age * v->rate + .22 * sinf(v->age * 8));
  float lag = fminf(Travel - 2, v->slack + v->depth * (1 + swing));
  v->slack *= v->recovery;
  int whole = (int)lag;
  int read = (v->head - whole) & (Travel - 1);
  v->string[v->head] = x;
  v->head = (v->head + 1) & (Travel - 1);
  float a = v->string[read], b = v->string[(read - 1) & (Travel - 1)];
  return a + (b - a) * (lag - whole);
}
static float string_sample(Synth *s, Voice *v) {
  float x = tick_modes(v);
  if (VOICE == Air)
    return x;
  if (VOICE <= Bass)
    x = bridge(v, x);
  // Excitation at the bridge dies away rapidly after the pick reaches the string.
  float noise = random_bipolar(s);
  v->z1 += .52f * (noise - v->z1);
  v->z2 += .12f * (noise - v->z2);
  float pick = (v->z1 - v->z2) * v->sweep * (VOICE == Keys ? 1 : v->contact);
  v->sweep *= v->z3;
  if (VOICE == Keys)
    return x + .13f * pick;
  if (VOICE == Clean) {
    // Short, brighter contact at the moment the plectrum leaves the string.
    float snap = sqrtf(v->sweep);
    v->z4 += .334f * (x - v->z4);
    return x + (x - v->z4) * snap * 1.65f + pick * 1.54f;
  }
  if (VOICE == Drive || VOICE == Lead) {
    float scrape = (v->z1 - v->z2) * (.018f + .64f * sqrtf(v->sweep));
    // A little collision buzz on the loudest excursions. The threshold
    // rises as energy leaves the string. The contact is part of the DI.
    float touch = fmaxf(0, fabsf(x) - (.52f + .32f * (1 - v->velocity)));
    float contact = copysignf(touch, x);
    v->z4 += .32f * (contact - v->z4);
    x += .51f * (contact - v->z4) + scrape * (.44f + fabsf(x));
  }
  return x + pick * (VOICE == Clean ? .84f : VOICE == Bass ? .11f : 1.04f);
}
