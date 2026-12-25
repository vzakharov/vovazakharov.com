// Stable class ID across hosts and operating systems.
static const S(TUID) uid = SMTG_INLINE_UID(0x485A4E53, 0xC6774A21, 0x99BC079A, 0x72913200 + VOICE);
static Result factoryQuery(void *p, const char *iid, void **out) {
  *out = NULL;
  if (!MATCH(FUnknown) && !MATCH(IPluginFactory) && !MATCH(IPluginFactory2))
    return S(kNoInterface);
  *out = p;
  return 0;
}
static uint32_t immortal(void *p) { return 1; }
static Result factoryInfo(void *p, struct S(PFactoryInfo) * info) {
  memset(info, 0, sizeof(*info));
  strcpy(info->vendor, "Horizons");
  return 0;
}
static int one(void *p) { return 1; }
static Result typeInfo(void *p, int index, struct S(PClassInfo) * info) {
  if (index)
    return S(kInvalidArgument);
  memset(info, 0, sizeof(*info));
  memcpy(info->cid, uid, 16);
  info->cardinality = 0x7fffffff;
  strcpy(info->name, PLUGIN_NAME);
  strcpy(info->category, "Audio Module Class");
  return 0;
}
static Result typeInfo2(void *p, int index, struct S(PClassInfo2) * info) {
  if (index)
    return S(kInvalidArgument);
  struct S(PClassInfo) old;
  typeInfo(p, 0, &old);
  memset(info, 0, sizeof(*info));
  memcpy(info->cid, old.cid, 16);
  info->cardinality = old.cardinality;
  strcpy(info->name, old.name);
  strcpy(info->category, old.category);
  strcpy(info->subCategories, !FX ? "Instrument|Synth" : VOICE == Space ? "Fx|Reverb" : "Fx|Distortion");
  strcpy(info->vendor, "Horizons");
  strcpy(info->version, "1.3.0");
  strcpy(info->sdkVersion, "VST 3.8.1");
  return 0;
}
static Result create(void *p, const char *classId, const char *iid, void **out) {
  *out = NULL;
  if (memcmp(classId, uid, 16))
    return S(kNoInterface);
  Instance *s = calloc(1, sizeof(*s));
  if (!s)
    return S(kOutOfMemory);
  s->component = (Face){&component, s};
  s->editor = (Face){&controller, s};
  s->processor = (Face){&processor, s};
  atomic_init(&s->refs, 1);
  s->rate = 44100;
  for (int i = 0; i < NPARAM; i++)
    atomic_init(&s->params[i], .5);
  Result result = query(&s->component, iid, out);
  dispose(&s->component);
  return result;
}
static S(IPluginFactory2Vtbl) methods = {factoryQuery, immortal, immortal, factoryInfo,
                                         one,          typeInfo, create,   typeInfo2};
static S(IPluginFactory2) factory = {&methods};
#ifdef _WIN32
#define PUBLIC __declspec(dllexport)
PUBLIC bool InitDll(void) { return true; }
PUBLIC bool ExitDll(void) { return true; }
#else
#define PUBLIC __attribute__((visibility("default")))
#ifdef __APPLE__
PUBLIC bool bundleEntry(void *module) { return true; }
PUBLIC bool bundleExit(void) { return true; }
#else
PUBLIC bool ModuleEntry(void *module) { return true; }
PUBLIC bool ModuleExit(void) { return true; }
#endif
#endif
PUBLIC S(IPluginFactory) * GetPluginFactory(void) { return (S(IPluginFactory) *)&factory; }
