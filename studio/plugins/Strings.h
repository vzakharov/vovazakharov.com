// Pickup response in relative amplitude at twelve partials, estimated by
// register on exposed notes. Each mode also has its own pitch and damping.
static const float pickups[][12] = {
    {32, 41, 3, 7, 9, 10, 9, 9, 2, 2, 3, 16},    {12, 20, 16, 5, 4, 12, 33, 18, 12, 4, 4, 2},
    {12, 19, 14, 8, 6, 19, 30, 13, 12, 5, 4, 2}, {8, 13, 20, 6, 10, 16, 24, 16, 5, 4, 3, 2},
    {17, 22, 6, 14, 8, 8, 38, 11, 4, 5, 5, 5},   {9, 34, 26, 10, 6, 13, 30, 13, 6, 7, 13, 5},
    {6, 21, 22, 6, 5, 29, 22, 9, 13, 10, 3, 1},  {19, 37, 15, 7, 16, 36, 10, 11, 4, 1, 1, 1},
    {30, 28, 10, 8, 13, 13, 6, 9, 2, 1, 1, 1},   {43, 26, 6, 8, 24, 11, 8, 4, 2, 2, 1, 1}};
static float pickup(int key, int h) {
  if (h > 12)
    return .086f * expf(-.22f * (h - 12));
  static const int frets[] = {55, 59, 60, 62, 64, 65, 67, 69, 71, 72};
  int k = 0;
  while (k < 9 && 2 * key > frets[k] + frets[k + 1])
    k++;
  return pickups[k][h - 1] * .030f;
}
static void excite(Synth *s, Voice *v) {
  double f = v->pitch;
  float velocity = v->velocity;
  float tone = s->param[Colour], shape = s->param[Character];
  // Fade from a beating pad to a single, damped bass voice at the
  // dark, fast end of the Air controls. Keep the treble strings free.
  float damper = VOICE == Air && v->key <= 45
                     ? fmaxf(0, fminf(1, fminf((.25f - tone) * 5, (shape - .60f) * 5)))
                     : 0;
  float jitter = random_bipolar(s);
  double attack = .0039, release = .163, life = 2.85;
  float amp = .073f;
  double stretch = .00031 * pow(246.94 / f, 2.5);
  if (VOICE == Clean || VOICE == Bass) {
    double relax = .017 + .005 * jitter;
    double stretch0 = (VOICE == Bass ? .009 : .024);
    v->slack = s->rate * relax * stretch0 * velocity * velocity * (1 + .26 * jitter);
    v->recovery = env(relax, s->rate);
    v->rate = TAU * (4.72 + .83 * jitter);
    v->depth = s->rate * (.000079 + .000017 * jitter);
    v->contact = .65f + .44f * velocity + .24f * random_bipolar(s);
    v->z3 = env(.0086 + .0021 * jitter, s->rate);
  }
  if (VOICE == Bass) {
    amp = .207;
    life = velocity < .70 ? 22 : 12.5;
    attack = .002;
    release = .025;
    stretch = .000035;
  } else if (VOICE == Keys) {
    amp = .128;
    life = .66;
    attack = .0029;
    release = .274;
    stretch = .00024;
  } else if (VOICE == Air) {
    amp = tone > .5 ? .055 : .094;
    life = 7;
    attack = (.019 + .19 * (1 - shape)) * (1 - .29 * damper);
    release = .35 - .328 * damper;
    stretch = .000005;
    v->rate = TAU * (4.72 + jitter);
    v->depth = s->rate * (.000059 + .000036 * jitter);
    v->slack = .00047 * s->rate;
    v->recovery = env(.132, s->rate);
  }
  v->attack = 1 - env(attack, s->rate);
  v->decay = env(life, s->rate);
  v->release = env(release, s->rate);
  v->amp = amp * powf(velocity, VOICE == Clean ? .88f : 1.26f);
  double pick = (.139 + .094 * shape + .028 * jitter) * TAU / 2;
  for (int h = 1; h <= 20; h++) {
    double freq = f * h * sqrt(1. + stretch * (h * h - 1));
    float brightness = exp(-(.073 * (1 - velocity) + .115 * (.5 - tone)) * (h - 1));
    float level;
    double sustain;
    double phase = .06 * h * jitter;
    if (VOICE == Clean) {
      level = pickup(v->key, h) * (.96 + .13 * sin(pick * h) + .10 * random_bipolar(s));
      if (v->key == 64) {
        // The open high E couples less strongly to the neck pickup.
        static const float response[] = {.36f, 1.16f, 1.78f, .98f, 1.42f, 1.47f, .86f};
        if (h <= 7)
          level *= response[h - 1];
      }
      sustain = (1 + .22 * random_bipolar(s)) / (.19 + .041 * h + .00000032 * freq * freq);
      phase += .32 * h + 1.22 * sin(.82 * h) + .85 * random_bipolar(s);
      // The short bridge impulse falls between the string resonances.
      if (h < 6)
        add_mode(s, v, (405 + 528 * h) * (1 + .057 * jitter), phase, .14 * sin(pick * h), .01 + .003 * h);
      if (freq > 4360)
        level *= 1.18;
      else if (freq > 3300)
        level *= 1.66;
    } else if (VOICE == Bass) {
      // The plucking point and bridge pickup suppress the fundamental
      // on the lowest wound string. A strong third partial survives.
      float third = fminf(.91f, fmaxf(.14f, .15f + (28 - v->key) * .141f));
      const float low[] = {.12, 1, third, .28, .073, .06, .048, .037};
      const float mid[] = {1, .53, .14, .09, .052, .044, .036, .026};
      level = h <= 8 ? (v->key < 31 ? low : mid)[h - 1] : .041 * pow(.81, h - 9);
      float soft = fminf(1, fmaxf(0, (.73f - velocity) * 12));
      if (v->key >= 31) {
        if (h == 1)
          level *= 1 - .7f * soft;
        else if (h == 2)
          level *= 1 + .43f * soft;
      }
      if (v->key < 31)
        level *= 1.10 - .21 * third;
      if (h >= 3)
        level *= .49 + shape;
      sustain = 1. / (.018 * h + .0031 * h * h);
      phase += 1.08 * h + .32 * h * h;
    } else if (VOICE == Keys) {
      level = pow(.435, h - 1) / sqrt(h);
      sustain = 1. / (.12 * h * h);
      phase += .61 * h;
    } else {
      float warmth = powf(1 - tone, 3);
      level = exp(-(.073f + .94f * warmth) * (h - 1)) / (h % 2 ? pow(h, .67) : pow(h, .82));
      if (v->key > 76)
        level *= .82f;
      if (tone > .5f && h <= 16) {
        float bow = (tone - .5f) * 1.7;
        float projection = expf(-square((freq - 970) / 440)) + .61f * expf(-square((freq - 2440) / 510));
        level *= 1 + bow * (projection - .24f);
        add_mode(s, v, freq * (1.008 + .004 * jitter), phase + h * 2.35, .22f * level, 6.1);
      }
      sustain = 24.;
      phase += TAU * random_bipolar(s);
    }
    level *= brightness;
    float split = VOICE == Air ? .0055f : VOICE == Keys ? .0015f : .0021f;
    split *= 1 - damper;
    double drift = (VOICE == Air ? 1.003 : 1.) + .00166 * jitter - .28 * split;
    drift -= .006 * damper;
    if (VOICE == Clean) {
      drift += .0013 + .001 * random_bipolar(s);
      split *= 1 + .56f * random_bipolar(s);
    }
    add_mode(s, v, freq * drift, phase, level * (VOICE == Clean ? .86 : .77), sustain);
    if (h <= 12 && VOICE != Bass)
      add_mode(s, v, freq * (drift + split), phase + (VOICE == Clean ? 1.35 : .55),
               level * (VOICE == Clean ? .25 : .33), sustain * .86);
    if (VOICE == Clean && h <= 10)
      add_mode(s, v, freq * (drift - .0058), phase + 1.6, level * .42, .036 + .018 * jitter);
  }
}
static float bridge(Voice *v, float x) {
  float weight = fminf(1, fmaxf(0, (v->age - .105) * 4.1));
  float swing = weight * sinf(v->age * v->rate + .22 * sinf(v->age * 8));
  if (VOICE == Clean)
    swing += .17f * sinf(81 * v->age + .31f * v->key) + .13f * sinf(39 * v->age + v->rate);
  float lag = fmaxf(0, fminf(Travel - 2, v->slack + v->depth * (1 + swing)));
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
  if (VOICE == Air) {
    // Separate pitch motion and bow contact on each sustained note.
    float noise = random_bipolar(s);
    v->z1 += fminf(.9f, 8800 / s->rate) * (noise - v->z1);
    v->z2 += fminf(.9f, 1800 / s->rate) * (noise - v->z2);
    return bridge(v, x) + (.12f + .32f * s->param[Colour]) * x * (v->z1 - v->z2);
  }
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
    // The edge drags against the winding before sliding off the string.
    // Pitch emerges as the noise narrows and the picked string rings.
    float rub = fmaxf(0, 1 - v->age * (96 + 43 * v->velocity));
    v->wire[1] += fminf(.86f, 18200 / s->rate) * (pick - v->wire[1]);
    v->wire[2] += fminf(.85f, 7100 / s->rate) * (v->wire[1] - v->wire[2]);
    float drag = (v->wire[1] - v->wire[2]) * rub * 2.96f;
    x *= (1 - rub * rub);
    float snap = sqrtf(v->sweep);
    v->z4 += .334f * (x - v->z4);
    v->wire[0] += fminf(.9f, 9500 / s->rate) * (x - v->wire[0]);
    float fret = (x - v->wire[0]) * (.021f + .041f * snap) * noise;
    return x + fret + drag + (x - v->z4) * snap * 1.09f + pick * .83f;
  }
  return x + pick * .34f;
}
