// Single-component VST3 implementation, with host-native controls.
#include "Horizons.h"
#include "vst3_c_api.h"
#include <stdbool.h>
#include <stdlib.h>
#include <stdio.h>
#include <stdatomic.h>

#define V(n) Steinberg_Vst_##n
#define S(n) Steinberg_##n
typedef S(tresult) Result;
typedef struct Instance Instance;
typedef struct {
  const void *vt;
  Instance *self;
} Face;
struct Instance {
  Face component, processor, editor;
  atomic_uint refs;
  double rate;
  _Atomic double params[NPARAM];
  Synth synth;
};
static Instance *owner(void *face) { return ((Face *)face)->self; }
static uint32_t retain(void *p) { return ++owner(p)->refs; }
static uint32_t dispose(void *p) {
  Instance *s = owner(p);
  unsigned refs = --s->refs;
  if (!refs)
    free(s);
  return refs;
}
#define MATCH(n) (!memcmp(iid, Steinberg_##n##_iid, 16))
static Result query(void *p, const char *iid, void **out) {
  Instance *s = owner(p);
  *out = NULL;
  if (MATCH(FUnknown) || MATCH(IPluginBase) || MATCH(Vst_IComponent))
    *out = &s->component;
  else if (MATCH(Vst_IAudioProcessor))
    *out = &s->processor;
  else if (MATCH(Vst_IEditController))
    *out = &s->editor;
  else
    return S(kNoInterface);
  retain(p);
  return 0;
}
static void utf(V(TChar) * dst, const char *src) {
  while (*src)
    *dst++ = *src++;
  *dst = 0;
}
static Result init(void *p, S(FUnknown) * host) { return 0; }
static Result done(void *p) { return 0; }
static Result cid(void *p, char *out) { return S(kResultFalse); }
static Result mode(void *p, int m) { return 0; }
static int buses(void *p, int type, int dir) {
  return (type == 0 && (dir == 1 || (dir == 0 && FX))) || (!FX && type == 1 && dir == 0);
}
static Result bus(void *p, int type, int dir, int idx, struct V(BusInfo) * b) {
  if (idx || !b || !buses(p, type, dir))
    return S(kInvalidArgument);
  memset(b, 0, sizeof(*b));
  b->mediaType = type;
  b->direction = dir;
  b->channelCount = type ? 16 : 2;
  b->flags = 1;
  utf(b->name, type ? "MIDI" : dir ? "Output" : "Stereo in");
  return 0;
}
static Result routing(void *p, struct V(RoutingInfo) * a, struct V(RoutingInfo) * b) {
  return S(kNotImplemented);
}
static Result activeBus(void *p, int t, int d, int n, uint8_t on) {
  return !n && buses(p, t, d) ? 0 : S(kInvalidArgument);
}
static Result active(void *p, uint8_t on) {
  Instance *s = owner(p);
  if (on) {
    double values[NPARAM];
    for (int i = 0; i < NPARAM; i++)
      values[i] = s->params[i];
    start(&s->synth, s->rate, values);
  }
  return 0;
}
static Result set(void *p, uint32_t id, double value) {
  if (id >= NPARAM || !isfinite(value))
    return S(kInvalidArgument);
  owner(p)->params[id] = fmax(0, fmin(1, value));
  return 0;
}
static double get(void *p, uint32_t id) { return id < NPARAM ? owner(p)->params[id] : 0; }
static Result restore(void *p, S(IBStream) * stream) {
  double values[NPARAM];
  int n = 0;
  if (!stream || stream->lpVtbl->read(stream, values, sizeof values, &n) || n != sizeof values)
    return S(kResultFalse);
  for (unsigned i = 0; i < NPARAM; i++)
    set(p, i, values[i]);
  return 0;
}
static Result save(void *p, S(IBStream) * stream) {
  double values[NPARAM];
  int n = 0;
  for (unsigned i = 0; i < NPARAM; i++)
    values[i] = get(p, i);
  if (!stream || stream->lpVtbl->write(stream, values, sizeof values, &n) || n != sizeof values)
    return S(kResultFalse);
  return 0;
}
static int count(void *p) { return NPARAM; }
static Result info(void *p, int i, struct V(ParameterInfo) * o) {
  if (i < 0 || i >= NPARAM)
    return S(kInvalidArgument);
  const char *names[] = {"Output", "Tone",
                         VOICE == Glass   ? "Compression"
                         : VOICE == Space ? "Decay"
                         : FX             ? "Gain"
                         : VOICE == Kit   ? "Shell size"
                         : VOICE == Air   ? "Attack speed"
                                          : "Touch",
                         FX ? "Room" : "Sustain"};
  memset(o, 0, sizeof(*o));
  o->id = i;
  o->flags = 1;
  o->defaultNormalizedValue = .5;
  utf(o->title, names[i]);
  utf(o->shortTitle, names[i]);
  utf(o->units, "%");
  return 0;
}
static Result display(void *p, uint32_t id, double v, V(TChar) * out) {
  char buf[32];
  snprintf(buf, sizeof buf, "%.1f", 100 * v);
  utf(out, buf);
  return 0;
}
static Result parse(void *p, uint32_t id, V(TChar) * txt, double *v) {
  char buf[32] = {0};
  for (int i = 0; i < 31 && txt[i]; i++)
    buf[i] = (char)txt[i];
  char *end;
  double x = strtod(buf, &end);
  if (end == buf || !isfinite(x))
    return S(kResultFalse);
  *v = fmax(0, fmin(1, x * .01));
  return 0;
}
static double plain(void *p, uint32_t id, double v) { return 100 * v; }
static double normal(void *p, uint32_t id, double v) { return .01 * v; }
static Result handler(void *p, struct V(IComponentHandler) * h) { return 0; }
static struct S(IPlugView) * view(void *p, const char *name) { return NULL; }

static Result arrange(void *p, V(SpeakerArrangement) * in, int ni, V(SpeakerArrangement) * out, int no) {
  return no == 1 && out[0] == 3 && ni == FX && (!FX || in[0] == 3) ? 0 : S(kResultFalse);
}
static Result layout(void *p, int d, int i, V(SpeakerArrangement) * out) {
  if (i || !buses(p, 0, d))
    return S(kInvalidArgument);
  *out = 3;
  return 0;
}
static Result supports(void *p, int bits) { return bits == 0 || bits == 1 ? 0 : S(kResultFalse); }
static uint32_t latency(void *p) { return 0; }
static uint32_t tail(void *p) { return (uint32_t)(3 * owner(p)->rate); }
static Result setup(void *p, struct V(ProcessSetup) * c) {
  if (!(c->sampleRate >= 8000 && c->sampleRate <= 768000))
    return S(kInvalidArgument);
  owner(p)->rate = c->sampleRate;
  return 0;
}
#include "Process.h"
static V(IComponentVtbl) component = {query, retain, dispose, init,      done,   cid,     mode,
                                      buses, bus,    routing, activeBus, active, restore, save};
static V(IEditControllerVtbl) controller = {query,   retain, dispose, init, done,    restore,
                                            restore, save,   count,   info, display, parse,
                                            plain,   normal, get,     set,  handler, view};
static V(IAudioProcessorVtbl) processor = {query,   retain, dispose, arrange, layout, supports,
                                           latency, setup,  active,  process, tail};
#include "Factory.h"
