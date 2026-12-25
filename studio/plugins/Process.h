static void midi(Synth *s, struct V(Event) * e) {
  if (!e->type) {
    struct V(NoteOnEvent) *n = &e->Steinberg_Vst_Event_noteOn;
    note_on(s, n->channel, n->pitch, n->noteId, n->velocity, n->tuning);
  } else if (e->type == 1) {
    struct V(NoteOffEvent) *n = &e->Steinberg_Vst_Event_noteOff;
    note_off(s, n->channel, n->pitch, n->noteId);
  }
}
#define BUFS32 Steinberg_Vst_AudioBusBuffers_channelBuffers32
#define BUFS64 Steinberg_Vst_AudioBusBuffers_channelBuffers64
static Result process(void *p, struct V(ProcessData) * d) {
  Synth *s = &owner(p)->synth;
  V(IParameterChanges) *changes = d->inputParameterChanges;
  if (changes) {
    int n = changes->lpVtbl->getParameterCount(changes);
    for (int i = 0; i < n; i++) {
      V(IParamValueQueue) *q = changes->lpVtbl->getParameterData(changes, i);
      if (!q)
        continue;
      int k = q->lpVtbl->getPointCount(q), t;
      double val;
      if (k > 0 && !q->lpVtbl->getPoint(q, k - 1, &t, &val))
        set(p, q->lpVtbl->getParameterId(q), val);
    }
  }
  if (!d->numOutputs || !d->numSamples)
    return 0;
  for (unsigned i = 0; i < NPARAM; i++) {
    double val = get(p, i);
    if ((float)val != s->param[i])
      change(s, i, val);
  }
  V(IEventList) *events = d->inputEvents;
  int n = !FX && events ? events->lpVtbl->getEventCount(events) : 0;
  int j = 0;
  struct V(Event) e = {0};
  int pending = n > 0 && !events->lpVtbl->getEvent(events, j++, &e);
  struct V(AudioBusBuffers) *in = d->inputs, *out = d->outputs;
  if (!out || out->numChannels < 2)
    return S(kInvalidArgument);
  out->silenceFlags = 0;
  int wide = d->symbolicSampleSize;
  for (int i = 0; i < d->numSamples; i++) {
    while (pending && e.sampleOffset <= i) {
      midi(s, &e);
      pending = j < n && !events->lpVtbl->getEvent(events, j++, &e);
    }
    float l = 0, r = 0;
    if (FX) {
      if (d->numInputs && in && in->numChannels >= 2) {
        l = wide ? in->BUFS64[0][i] : in->BUFS32[0][i];
        r = wide ? in->BUFS64[1][i] : in->BUFS32[1][i];
      }
      effect(s, &l, &r);
    } else
      sample(s, &l, &r);
    if (wide) {
      out->BUFS64[0][i] = l;
      out->BUFS64[1][i] = r;
    } else {
      out->BUFS32[0][i] = l;
      out->BUFS32[1][i] = r;
    }
  }
  return 0;
}
