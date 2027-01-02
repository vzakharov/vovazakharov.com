// Two gain stages. Input shelving keeps the attack out of the low-frequency
// overload region. Bias and supply sag follow each channel's playing level.
static float valve(float x, float bias) { return tanhf(x + bias) - tanhf(bias); }
static float cabinet(Synth *s, int i, float x) {
  float *z = s->ampState[i];
  Pole *p = s->cabinet[i];
  float high = x - .86f * svf(&p[0], x);
  float load = lowpass(z, fabsf(high), (fabsf(high) > *z ? 90.f : 8.f) / s->rate);
  float gain = (8 + 60 * square(s->param[Character] + .16f)) / (1 + 6.f * load);
  float bias = .06f + .43f * load;
  float stage = gain * (high + .79f * (high - svf(&p[1], high)));
  float y = 0;
  // Interpolate into the nonlinear stages at four times the session rate.
  for (int j = 1; j <= 4; j++) {
    float a = valve(z[1] + .25f * j * (stage - z[1]), bias);
    float bright = a - .56f * lowpass(z + 2, a, 810.f / s->rate);
    float b = valve((2.3f + 2.8f * s->param[Character]) * bright, -.13f);
    y += lowpass(z + 3, b, 14500.f / s->rate);
  }
  z[1] = stage;
  y *= .25f;
  float cone = y - svf(&p[2], y);
  // Let more of the low-gain channel follow the pick.
  if (VOICE == Solo) {
    float linear = tanhf(6 * high);
    cone = .89f * cone + .25f * linear;
  }
  // A low string drives the whole cabinet. A quiet high string should
  // have room to recede when the player eases off.
  float force = lowpass(z + 4, load, 36.f / s->rate);
  float level = VOICE == Solo ? 1 : .50f + .5f * fminf(1, force * 28);
  cone *= level;
  // Cabinet and off-axis microphone. Shape broad resonances and cone
  // breakup before the rapid roll-off above the speaker's usable range.
  float mic = cone;
  for (int j = 3; j <= 11; j++)
    svf(&p[j], cone);
  mic += -.092f * p[3].band - .032f * p[4].band + .13f * p[5].band + .12f * p[6].band;
  mic += .02f * p[7].band + .63f * p[8].band - .22f * p[9].band + .25f * p[10].band + .04f * p[11].band;
  if (VOICE == Iron)
    mic += s->param[Colour] * (.21f * p[11].band - .048f * p[8].band);
  float out = svf(&p[12], svf(&p[13], mic));
  return .151f * out;
}
static float clean_speaker(Pole *p, float x) {
  // Keep the cabinet's lower-mid resonance and a broader presence peak
  // after drive, ahead of the common room send.
  svf(p + 3, x);
  svf(p + 4, x);
  return svf(p + 13, x + .24f * p[3].band + .13f * p[4].band);
}
static float doublet(Synth *s, float x, float delay) {
  int w = s->counter;
  s->dry[w] = x;
  float depth = (VOICE == Glass ? .00084f : .00091f) * s->rate;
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
               : VOICE == Solo    ? .355f
               : VOICE == BassAmp ? .008f
               : VOICE == Space   ? .347f
                                  : .257f;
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
    if (VOICE == Solo)
      right = .05f * right + .96f * doublet(s, right, .0188f);
    left = cabinet(s, 0, left);
    right = cabinet(s, 1, right);
    if (VOICE == Solo) {
      left = svf(&s->cabinet[0][14], left);
      right = svf(&s->cabinet[1][14], right);
    }
  } else if (VOICE == BassAmp) {
    float x = (left + right) * .5f;
    float grit = tanhf(x * (2 + 5 * s->param[Character]) + .14f) - .13909245f;
    float top = grit - lowpass(&s->ampState[0][0], grit, (450.f + 720.f * s->param[Colour]) / s->rate);
    float body = lowpass(&s->ampState[1][0], x, 1060.f / s->rate);
    left = right = body * 1.13f + .048f * top;
  } else if (VOICE == Glass) {
    float *z = s->ampState[0];
    float tilt = s->param[Colour] - .5f;
    float chorus = doublet(s, right, .0101f);
    int w = s->counter;
    float echo = s->dry[(w - (int)(.087f * s->rate)) & (Ring - 1)];
    float bounce = s->dry[(w - (int)(.129f * s->rate)) & (Ring - 1)];
    float input = .5f * (left * left + right * right);
    float level = sqrtf(lowpass(z + 5, input, (input > z[5] ? 292 : 75) / s->rate));
    float gain = 2.86f / (1 + 28.1f * s->param[Character] * level);
    left = .92f * left - .07f * chorus;
    right = .91f * right + .23f * chorus;
    left += s->param[Room] * (.34f * echo + .24f * bounce);
    right += s->param[Room] * (.22f * echo + .33f * bounce);
    left += tilt * (left - lowpass(z, left, .19f));
    right += tilt * (right - lowpass(z + 1, right, .19f));
    left = .53f * valve(gain * left * 1.89f, .25f);
    right = .53f * valve(gain * right * 1.89f, .25f);
    left -= lowpass(z + 2, left, 215.f / s->rate);
    right -= lowpass(z + 3, right, 215.f / s->rate);
    left = clean_speaker(s->cabinet[0], left);
    right = clean_speaker(s->cabinet[1], right);
  }
  ambience(s, &left, &right);
  *l = left * 2 * s->param[Level];
  *r = right * 2 * s->param[Level];
}
