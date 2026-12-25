// Soft clip both pickups, send them to different cabinet resonances.
static float cabinet(Synth *s, int i, float x) {
  float *z = s->ampState[i];
  Pole *p = s->cabinet[i];
  float high = x - .85f * svf(&p[0], x);
  float stage = high + 1.96f * (high - lowpass(z, high, .13f));
  // Sag is local to the power stage, so recorded DI and pickup models
  // respond to exactly the same input level and picking dynamics.
  float drive = fabsf(high);
  float load = lowpass(z + 3, drive, (drive > z[3] ? 112.f : 9.f) / s->rate);
  float gain = (5 + 42 * square(s->param[Character] + .11f)) / (1 + 3.8f * load);
  float a = tanhf(gain * stage + .061f) - .06092445f;
  float b = tanhf(gain * .5f * (stage + z[1]) + .061f) - .06092445f;
  z[1] = stage;
  float y = (a + b) * .5f;
  float base = svf(&p[1], y);
  float bright = y - .64f * base;
  float edge = tanhf(2.28f * bright);
  float presence = svf(&p[2], edge);
  float cone = svf(&p[4], edge);
  float out = svf(&p[3], .38f * presence + .62f * cone + .48f * edge - .365f * base);
  out = svf(&p[5], out);
  float bite = out - svf(&p[6], out);
  float sparkle = bite - svf(&p[7], bite);
  float low = lowpass(z + 2, out, 600.f / s->rate);
  float body = svf(&p[8], out - low);
  float upper = svf(&p[9], edge);
  float breakup = svf(&p[10], out);
  float box = svf(&p[11], out);
  float mic = (out - low) * .42f + .17f * bite + .60f * sparkle + .49f * body + .11f * upper +
              .19f * (out - breakup) - .13f * box;
  // Cone and grille. Reduce the midrange horn resonance and let some
  // upper pick noise reach the microphone before the high cut.
  svf(&p[12], mic);
  svf(&p[13], edge);
  mic -= .38f * p[12].band;
  mic -= .121f * p[13].band;
  // Broad peaks of a closed cabinet. The two speaker positions have
  // different resonances but share the same dry input and amp controls.
  svf(&p[14], mic);
  svf(&p[15], mic);
  svf(&p[16], mic);
  svf(&p[17], mic);
  float closeMic = mic + .326f * p[14].band - .154f * p[15].band + .115f * p[16].band + .229f * p[17].band;
  return closeMic * .205f;
}
static float doublet(Synth *s, float x, float delay) {
  int w = s->counter;
  s->dry[w] = x;
  float depth = (VOICE == Glass ? .00074f : .00009f) * s->rate;
  s->mod += TAU * (VOICE == Glass ? .43f : .37f) / s->rate;
  if (s->mod > TAU * 32)
    s->mod -= TAU * 32;
  float t = delay * s->rate + depth * (.72f * sinf(s->mod) + .28f * sinf(s->mod * 1.8125f));
  int k = (int)t;
  float a = s->dry[(w - k) & (Ring - 1)], b = s->dry[(w - k - 1) & (Ring - 1)];
  return a + (b - a) * (t - k);
}
static void ambience(Synth *s, float *l, float *r) {
  int w = s->counter;
  float taps[4];
  for (int i = 0; i < 4; i++)
    taps[i] = lowpass(&s->feedback[i], s->line[i][(w - s->lengths[i]) & (Ring - 1)],
                      fmin(.9, (9200. + 18400 * s->param[Colour]) / s->rate));
  float sum = .5f * (taps[0] + taps[1] + taps[2] + taps[3]);
  float send = VOICE == Iron      ? .185f
               : VOICE == Solo    ? .189f
               : VOICE == BassAmp ? .008f
               : VOICE == Space   ? .25f
                                  : .262f;
  float decay = VOICE == Iron ? .71f : VOICE == Space ? .5f + .45f * s->param[Character] : .79f;
  for (int j = 0; j < 4; j++) {
    float source = (j & 1) ? *r : *l;
    s->line[j][w] = (j == 2 ? -source : source) + decay * (taps[j] - sum);
  }
  float wet = send * 2 * s->param[Room];
  *l += wet * (taps[0] - taps[3]);
  *r += wet * (taps[1] + taps[2]);
  s->counter = (w + 1) & (Ring - 1);
}
void effect(Synth *s, float *l, float *r) {
  float left = *l, right = *r;
  if (VOICE == Iron || VOICE == Solo) {
    // Separate short delays preserve the attack but move the two cabinets apart.
    // Short propagation difference and a dispersed second microphone.
    // Avoid sweeping a long delay across sustained distorted chords.
    float b = doublet(s, right, VOICE == Solo ? .0113f : .01273f);
    if (VOICE == Iron) {
      float *z = s->ampState[1] + 4;
      for (int j = 0; j < 6; j++) {
        float k = s->dispersion[j];
        float y = z[j] - k * b;
        z[j] = b + k * y;
        b = y;
      }
    }
    left = cabinet(s, 0, left);
    right = cabinet(s, 1, right * .064f + .949f * b);
  } else if (VOICE == BassAmp) {
    float x = (left + right) * .5f;
    float grit = tanhf(x * (2 + 5 * s->param[Character]) + .14f) - .13909245f;
    float top = grit - lowpass(&s->ampState[0][0], grit, (450.f + 720.f * s->param[Colour]) / s->rate);
    float body = lowpass(&s->ampState[1][0], x, 1060.f / s->rate);
    left = right = body * 1.21f + .026f * top;
  } else if (VOICE == Glass) {
    float gain = 1.f + 2.4f * s->param[Character];
    float tilt = s->param[Colour] - .5f;
    float chorus = doublet(s, right, .01385f);
    left = .93f * left - .099f * chorus;
    right = .94f * right + .32f * chorus;
    left += tilt * (left - lowpass(&s->ampState[0][0], left, .19f));
    right += tilt * (right - lowpass(&s->ampState[1][0], right, .19f));
    left = tanhf(gain * left) / gain;
    right = tanhf(gain * right) / gain;
  }
  ambience(s, &left, &right);
  *l = left * 2 * s->param[Level];
  *r = right * 2 * s->param[Level];
}
