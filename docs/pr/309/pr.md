# PR #309: feat(vova): share an Island flight from one rented GPU

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/309
- **Author:** @vzakharov (human)
- **Base ← Head:** main ← codex/island-flight
- **Draft:** no
- **Merged:** _not merged_
- **Created:** 2026-12-17T18:52:47Z
- **Updated:** 2026-12-23T15:02:11Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 18

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (no export committed on the branch yet). Resolved threads never count; an `(agent)` tail is a reply already given._

- **T01** `src/island-backend/app/api/lease.test.ts`:113 — unresolved — last: @vzakharov (human) 2026-12-19T12:01:39Z — "up to the handling agent" → [↓](#t01)
- **T02** `src/island-backend/entities/room/model/island-room.ts`:285 — unresolved — last: @vzakharov (human) 2026-12-23T15:01:26Z — "let's do it" → [↓](#t02)
- **T03** `.github/workflows/island-flight.yml`:23 — unresolved — last: @vzakharov (human) 2026-12-19T12:00:00Z — "let's add a launch parameter so we can start it from main (d…" → [↓](#t03)
- **T04** `docs/remove-before-merging/codex/island-flight/squash-message.md`:5 — unresolved — last: @vzakharov (human) 2026-12-19T12:00:47Z — "let's make 720/1440p a parameter, and I'm not sure why we ar…" → [↓](#t04)
- **T05** `src/island-backend/app/api/worker.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-19T12:02:02Z — "is this DRY via the other workers we already have?" → [↓](#t05)
- **T06** `src/island-backend/app/api/worker.ts`:18 — unresolved — last: @vzakharov (human) 2026-12-19T12:02:43Z — "constant time equality? + shouldn't the common mechanics be…" → [↓](#t06)
- **T07** `src/island-backend/entities/room/model/island-room.ts`:77 — unresolved — last: @vzakharov (human) 2026-12-19T12:03:55Z — "what do we mean by "room" in this context? at least a docstr…" → [↓](#t07)
- **T08** `src/island-backend/entities/room/model/island-room.ts`:70 — unresolved — last: @vzakharov (human) 2026-12-19T12:04:21Z — "fetching should be abstracted + typed (zod schema) + zod-par…" → [↓](#t08)
- **T09** `src/island-backend/entities/room/model/island-room.ts`:121 — unresolved — last: @vzakharov (human) 2026-12-19T12:05:12Z — "suggest defining a decorator that turns a "normal" function…" → [↓](#t09)
- **T10** `src/island-backend/scripts/lib/desktop.ts`:35 — unresolved — last: @vzakharov (human) 2026-12-19T12:06:54Z — "what's that and why is it hardcoded?" → [↓](#t10)
- **T11** `src/island-backend/scripts/lib/desktop.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-19T12:09:42Z — "need docstrings for functions" → [↓](#t11)
- **T12** `src/island-backend/scripts/lib/flight.ts`:65 — unresolved — last: @vzakharov (human) 2026-12-19T12:10:21Z — "this too -- swipe for other major functions where no docstri…" → [↓](#t12)
- **T13** `src/island-backend/scripts/container.sh`:1 — unresolved — last: @vzakharov (human) 2026-12-19T12:12:47Z — "just for my education, what's a vulkan and why do we need it…" → [↓](#t13)
- **T14** `src/island-backend/scripts/native.py`:4 — unresolved — last: @vzakharov (human) 2026-12-19T16:31:51Z — "is this some standard notation? just curious" → [↓](#t14)
- **R01** review by @vzakharov (human) — 2026-12-18T20:19:05Z → [↓](#r01)
- **R02** review by @vzakharov (human) — 2026-12-19T08:48:31Z → [↓](#r02)
- **C01** @vzakharov (human) — 2026-12-17T18:53:19Z — "Proposed squash body: ``` A remote browser renders Island in…" → [↓](#c01)
- **C02** @vzakharov (human) — 2026-12-23T14:54:19Z — "<!-- finalize-attestation 611f7237c27f110ed52550d43a04615f32…" → [↓](#c02)

---

## Body

## Summary

- Stream Island in Real mode to multiple browsers over WebRTC. The native sender tests NVENC, falls back to software H.264 and targets 720p at up to 30 fps. A guest can move, change the time of day, switch worlds and compare render and video frame rates.
- Anyone with the link can steer the same camera. Reloading, leaving or retrying keeps the link valid until the original cutoff. Give each viewer a separate WebRTC connection and bounded packet queue while encoding once. Keep open media channels alive through signaling outages.
- Use TypeScript for the build, invite command and GitHub Actions launcher. Python handles signaling, H.264 encoding and packet pacing. Once the renderer has encoded and decoded a visible 720p game frame and connected, the launcher emails a reusable link with the UTC cutoff and remaining time. The 30-minute rental includes startup.
- Restrict paid launches to the owner on `main`. After merge, the workflow uses the backend from main directly. Until then, #315 selects the latest `codex/island-flight` checkout once per run and records its commit. Search once a minute for up to 30 minutes and prefer nearby offers over the UK fallback. Require a rate below $0.50/hour plus transfer. Arm the independent 30-minute shutdown alarm only after finding an offer. Check removal from the runner too. Use a separate shutdown key for the Worker.
- Keep the browser sandbox enabled on GPU containers. Select the verified NVIDIA Vulkan driver even when the virtual display reports Mesa. Enable `fetch_redirect_error` so the shutdown alarm can contact Vast without forwarding credentials to a redirect target.

[Shared-flight validation](https://github.com/vzakharov/vovazakharov.com/actions/runs/51358929198) covers 3b56b9b9e. All 12 [vet jobs](https://github.com/vzakharov/vovazakharov.com/actions/runs/51358955870) passed on that synced revision. The [last paid run](https://github.com/vzakharov/vovazakharov.com/actions/runs/50464645357) used the earlier single-guest revision 90302bc. It confirmed rental removal after cancellation. Shared playback has been tested locally, including two WebRTC decoders and actual Worker signaling in workerd. It still needs a two-device test on Vast.

An earlier full local run passed 712 of 713 Island tests. `fit-drawn.test.ts` had the same floating-point differences on base 852329044d using Node 24.16.0 on macOS.

**Browser-only hosting limitation** — If the host loses its signaling WebSocket, existing video can continue while new connections fail. The browser host does not reconnect automatically. The native Vast sender retries signaling and preserves the managed reservation.

## QA Checklist

- [x] `validate` — Dispatch validation from the feature branch and confirm GitHub skips the flight job.
- [x] `invite` — Join twice with one link, disconnect one guest and rejoin without changing the cutoff. Check that the old link fails after shutdown.
- [x] `sharing` — Decode 720p on two receivers, send input from both and interrupt signaling without ending live media.
- [ ] `controls` — Fly through trees, toggle F and Shift+F, scrub time with the bracket keys and switch to Earth, world 0.
- [x] `mail` — Confirm the test email arrived from the main-branch check without requesting a rental.
- [ ] `flight` — During an approved paid trial, follow the email link on a second device. Confirm Real mode, usable motion and a countdown matching the email.
- [ ] `shutdown` — At cutoff, confirm the matching rental disappears from Vast and other instances remain untouched.

| Item | Automatable | Covered? | Notes |
| --- | --- | --- | --- |
| `validate` | integration | ✅ | GitHub run covers MASD, slice clusters, the Worker dry run and offline tests |
| `invite` | integration | ✅ | Local workerd verified routing, same-link rejoin and lease expiry |
| `sharing` | integration | ✅ | Native WebRTC loopback with two receivers and a late replacement |
| `controls` | e2e | ❌ | Input mapping has unit tests. Verify the rendered result in a browser. |
| `mail` | integration | ✅ | Verified receipt of the test message in the destination inbox. Check the shared-link wording on the next launch. |
| `flight` | manual-only | — | Check real playback and response to movement. |
| `shutdown` | integration | ❌ | Workerd exercised cleanup with simulated responses. Verify removal on Vast and a subsequent clean preflight. |

---

## Comments

- **C01** @vzakharov (human) — 2026-12-17T18:53:19Z — "Proposed squash body: ``` A remote browser renders Island in…" → [↓](#c01)
- **C02** @vzakharov (human) — 2026-12-23T14:54:19Z — "<!-- finalize-attestation 611f7237c27f110ed52550d43a04615f32…" → [↓](#c02)

<a id="c01"></a>

### Comment by @vzakharov (human) on 2026-12-17T18:53:19Z

[https://github.com/vzakharov/vovazakharov.com/pull/309#issuecomment-7817133680](https://github.com/vzakharov/vovazakharov.com/pull/309#issuecomment-7817133680)

Proposed squash body:

```
A remote browser renders Island in Real mode for guests on slower
devices. The native sender encodes one 720p stream at up to 30 fps
and sends it to each guest over WebRTC.

Guests can share one link, steer together, switch worlds and scrub
time. They can reload and rejoin until the rental ends. Press F
for a compact frame rate display in Island or to compare rendering
and playback rates on a flight.

The owner can launch a Vast container or VM from GitHub Actions.
With the backend on main, launches use the same revision as the
workflow. Email the link after the sender checks a video frame.
The 30 minutes include startup. The runner and a Cloudflare alarm
both check that Vast removes the rental, even if startup fails.

Co-authored-by: Codex <noreply@openai.com>
```

---

_Generated by [Codex](https://openai.com/codex/)_

---

<a id="c02"></a>

### Comment by @vzakharov (human) on 2026-12-23T14:54:19Z

[https://github.com/vzakharov/vovazakharov.com/pull/309#issuecomment-7997128498](https://github.com/vzakharov/vovazakharov.com/pull/309#issuecomment-7997128498)

<!-- finalize-attestation 611f7237c27f110ed52550d43a04615f3214439a -->

### Attestation

Verified 3b56b9b9e (`codex/island-flight`) against `main` @ 399219295 "feat(vova): paper on a spiking GPT-2 swarm, and pages built from TeX (#316)".

- `./scripts/vet.sh` — **green**
- CI on this PR — **nothing runs on a PR in this repo**
- CI-only buckets — **dispatched and passed ([Island validation](https://github.com/vzakharov/vovazakharov.com/actions/runs/51358929198))**

No workflow runs automatically on this PR. This comment records the verification.

The [pre-sync suite](https://github.com/vzakharov/vovazakharov.com/actions/runs/51355865978) passed after lint, formatting and type reuse fixes. Main merged cleanly. The local gate and all 12 [post-sync jobs](https://github.com/vzakharov/vovazakharov.com/actions/runs/51358955870) passed. The CLI lost its connection while watching the post-sync run. Reconnecting to the same run confirmed success. Only the temporary plan and squash proposal changed afterward.

Island validation passed 53 TypeScript and 18 Python tests and skipped the rental job. Local tests covered simultaneous receivers, rejoining with the original link and cutoff, and signaling isolation. Two-device playback on a paid GPU still needs a live test.

**Open review finding.** Browser-only hosts can lose signaling while video continues. New guests then cannot join until hosting is restored. The native Vast host retries signaling. GitHub rejected the separate review because an existing review was pending. That draft remains untouched.

---

_Generated by [Codex](https://openai.com/codex/)_

---

## Review threads

<a id="r01"></a>

### R01 — Review by @vzakharov (human) — COMMENTED

_2026-12-18T20:19:05Z_

[https://github.com/vzakharov/vovazakharov.com/pull/309#pullrequestreview-6417496741](https://github.com/vzakharov/vovazakharov.com/pull/309#pullrequestreview-6417496741)

**/five-percent**: 1 optional proposal, 0 critical
<!-- five-percent: 90302bc5c381153df147b43f56968162d21cf271 -->

<a id="r02"></a>

### R02 — Review by @vzakharov (human) — COMMENTED

_2026-12-19T08:48:31Z_

[https://github.com/vzakharov/vovazakharov.com/pull/309#pullrequestreview-6422616510](https://github.com/vzakharov/vovazakharov.com/pull/309#pullrequestreview-6422616510)

**/five-percent**: 1 proposal, 1 critical
<!-- five-percent: 92b49afc842aa2483ac60319437585f8bb8bcfb8 -->

- **T01** `src/island-backend/app/api/lease.test.ts`:113 — unresolved — last: @vzakharov (human) 2026-12-19T12:01:39Z — "up to the handling agent" → [↓](#t01)
- **T02** `src/island-backend/entities/room/model/island-room.ts`:285 — unresolved — last: @vzakharov (human) 2026-12-23T15:01:26Z — "let's do it" → [↓](#t02)
- **T03** `.github/workflows/island-flight.yml`:23 — unresolved — last: @vzakharov (human) 2026-12-19T12:00:00Z — "let's add a launch parameter so we can start it from main (d…" → [↓](#t03)
- **T04** `docs/remove-before-merging/codex/island-flight/squash-message.md`:5 — unresolved — last: @vzakharov (human) 2026-12-19T12:00:47Z — "let's make 720/1440p a parameter, and I'm not sure why we ar…" → [↓](#t04)
- **T05** `src/island-backend/app/api/worker.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-19T12:02:02Z — "is this DRY via the other workers we already have?" → [↓](#t05)
- **T06** `src/island-backend/app/api/worker.ts`:18 — unresolved — last: @vzakharov (human) 2026-12-19T12:02:43Z — "constant time equality? + shouldn't the common mechanics be…" → [↓](#t06)
- **T07** `src/island-backend/entities/room/model/island-room.ts`:77 — unresolved — last: @vzakharov (human) 2026-12-19T12:03:55Z — "what do we mean by "room" in this context? at least a docstr…" → [↓](#t07)
- **T08** `src/island-backend/entities/room/model/island-room.ts`:70 — unresolved — last: @vzakharov (human) 2026-12-19T12:04:21Z — "fetching should be abstracted + typed (zod schema) + zod-par…" → [↓](#t08)
- **T09** `src/island-backend/entities/room/model/island-room.ts`:121 — unresolved — last: @vzakharov (human) 2026-12-19T12:05:12Z — "suggest defining a decorator that turns a "normal" function…" → [↓](#t09)
- **T10** `src/island-backend/scripts/lib/desktop.ts`:35 — unresolved — last: @vzakharov (human) 2026-12-19T12:06:54Z — "what's that and why is it hardcoded?" → [↓](#t10)
- **T11** `src/island-backend/scripts/lib/desktop.ts`:1 — unresolved — last: @vzakharov (human) 2026-12-19T12:09:42Z — "need docstrings for functions" → [↓](#t11)
- **T12** `src/island-backend/scripts/lib/flight.ts`:65 — unresolved — last: @vzakharov (human) 2026-12-19T12:10:21Z — "this too -- swipe for other major functions where no docstri…" → [↓](#t12)
- **T13** `src/island-backend/scripts/container.sh`:1 — unresolved — last: @vzakharov (human) 2026-12-19T12:12:47Z — "just for my education, what's a vulkan and why do we need it…" → [↓](#t13)
- **T14** `src/island-backend/scripts/native.py`:4 — unresolved — last: @vzakharov (human) 2026-12-19T16:31:51Z — "is this some standard notation? just curious" → [↓](#t14)

<a id="t01"></a>

### `src/island-backend/app/api/lease.test.ts`:113 — unresolved

```diff
@@ -0,0 +1,121 @@
… 99 lines elided …
+    Response.json({ success: true, instances: [other] }),
+  ];
+  t.mock.method(globalThis, 'fetch', (url: string, options: Options) => {
+    assert.equal(options.headers.Authorization, 'Bearer test-cleanup');
```

**@vzakharov (human)** — 2026-12-18T20:19:05Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

Removing the compatibility flag would still leave this test green. The mock sees the right redirect option even when the deployed runtime rejects it before contacting Vast.

**Run one offline alarm test in workerd with the date and flags from the Island Wrangler config.** Have the stub construct a real Worker Request before returning each canned Vast response, then verify the lease clears on the next alarm.

The validation job would need a small Worker test entry and a local runtime startup. It could use the existing fixtures without a provider key or rental.

<details><summary>Why this catches the failure</summary>

The workflow dry-runs Wrangler and runs the lease test in Node. Neither step constructs the alarm’s requests under the configured compatibility date. That was the failure fixed by 4f0ae0a1e.

</details>

---
_Generated by Codex_

**@vzakharov (human)** — 2026-12-19T12:01:39Z

up to the handling agent

---

<a id="t02"></a>

### `src/island-backend/entities/room/model/island-room.ts`:285 — unresolved

```diff
@@ -0,0 +1,323 @@
… 277 lines elided …
+        this.env.LEASE_END_MS === undefined
+      )
+        this.state.storage.kv.delete('reservation');
+      for (const guest of this.state.getWebSockets('guest'))
+        guest.close(1000, 'Host disconnected');
+      return;
+    }
+    this.sendToHost(id, { left: true });
```

**@vzakharov (human)** — 2026-12-19T08:48:31Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · critical

A brief outage on the host’s signaling socket disconnects every viewer, even when video and controls still work. The room treats a lost socket as a deliberate departure.

**Keep established WebRTC connections alive through a signaling outage.** Let Leave, peer failure or the original deadline end the connection. Cancel negotiations that haven't finished.

This needs a distinct signal for lost contact and a test that drops each side’s WebSocket during playback. A vanished guest may occupy a peer until WebRTC detects the disconnect.

<details><summary>Where the disconnect happens</summary>

On host loss, `IslandRoom.departed` closes every guest socket with `Host disconnected`. The close handler in `features/flight/api/link.ts` then tears down the peer. On guest loss, the room sends `left: true`, so `Guests.route` in `peers.py` cancels the sender. The native `keep_connected` test exercises only one endpoint, so it misses the other endpoint closing the channel.

</details>

---

_Generated by [Codex](https://openai.com/codex/)_

**@vzakharov (human)** — 2026-12-23T15:01:26Z

let's do it

---

<a id="t03"></a>

### `.github/workflows/island-flight.yml`:23 — unresolved

```diff
@@ -17,10 +17,10 @@ on:
… 2 lines elided …
 
-# While main lacks the backend, use a fixed snapshot of #309 for both jobs.
-# Never accept a branch, PR number or arbitrary ref as a dispatch input.
+# The launcher runs with secrets. Keep its preview ref fixed here,
+# independent of dispatch inputs.
 env:
-  ISLAND_PREVIEW_SHA: '433f20ce9276aa7bacdfe377e2f128baab226ad9'
+  ISLAND_PREVIEW_REF: 'refs/heads/codex/island-flight'
```

**@vzakharov (human)** — 2026-12-19T12:00:00Z

let's add a launch parameter so we can start it from main (default) or arbitrary branch/sha

---

<a id="t04"></a>

### `docs/remove-before-merging/codex/island-flight/squash-message.md`:5 — unresolved

```diff
@@ -0,0 +1,24 @@
… 1 line elided …
+
+```
+A remote browser renders Island in Real mode for guests on slower
+devices. The native sender encodes one 720p stream at up to 30 fps
```

**@vzakharov (human)** — 2026-12-19T12:00:47Z

let's make 720/1440p a parameter, and I'm not sure why we are limiting to 30 fps?

---

<a id="t05"></a>

### `src/island-backend/app/api/worker.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-19T12:02:02Z

is this DRY via the other workers we already have?

---

<a id="t06"></a>

### `src/island-backend/app/api/worker.ts`:18 — unresolved

```diff
@@ -0,0 +1,32 @@
… 14 lines elided …
+      if (
+        env.LAUNCH_TOKEN === undefined ||
+        env.LAUNCH_TOKEN.length < 32 ||
+        request.headers.get('Authorization') !== `Bearer ${env.LAUNCH_TOKEN}`
```

**@vzakharov (human)** — 2026-12-19T12:02:43Z

constant time equality? + shouldn't the common mechanics be abstracted to a shared helper?

---

<a id="t07"></a>

### `src/island-backend/entities/room/model/island-room.ts`:77 — unresolved

```diff
@@ -0,0 +1,329 @@
… 71 lines elided …
+}
+
+/** One renderer, independent guest connections. Only signaling goes through the Worker. */
+export class IslandRoom {
```

**@vzakharov (human)** — 2026-12-19T12:03:55Z

what do we mean by "room" in this context? at least a docstring is in order

---

<a id="t08"></a>

### `src/island-backend/entities/room/model/island-room.ts`:70 — unresolved

```diff
@@ -0,0 +1,329 @@
… 52 lines elided …
+    throw new Error('Incomplete TURN configuration');
+  const response = await fetch(
+    `https://rtc.live.cloudflare.com/v1/turn/keys/${
+      env.TURN_KEY_ID
+    }/credentials/generate-ice-servers`,
+    {
+      method: 'POST',
+      headers: {
+        Authorization: `Bearer ${env.TURN_API_TOKEN}`,
+        'Content-Type': 'application/json',
+      },
+      body: JSON.stringify({ ttl: 2100 }),
+    },
+  );
+  if (!response.ok) throw new Error('TURN credentials unavailable');
+  const data: unknown = await response.json();
```

**@vzakharov (human)** — 2026-12-19T12:04:21Z

fetching should be abstracted + typed (zod schema) + zod-parsed

---

<a id="t09"></a>

### `src/island-backend/entities/room/model/island-room.ts`:121 — unresolved

```diff
@@ -0,0 +1,329 @@
… 112 lines elided …
+        : null;
+    return Response.json(
+      { deadline: rental?.deadline, invite },
+      {
+        headers: { 'Cache-Control': 'no-store' },
+      },
+    );
```

**@vzakharov (human)** — 2026-12-19T12:05:12Z

suggest defining a decorator that turns a "normal" function into a Response.json

---

<a id="t10"></a>

### `src/island-backend/scripts/lib/desktop.ts`:35 — unresolved

```diff
@@ -0,0 +1,192 @@
… 18 lines elided …
+
+const reserved = new BlockList();
+for (const [network, bits] of [
+  ['0.0.0.0', 8],
+  ['10.0.0.0', 8],
+  ['100.64.0.0', 10],
+  ['127.0.0.0', 8],
+  ['169.254.0.0', 16],
+  ['172.16.0.0', 12],
+  ['192.0.0.0', 24],
+  ['192.0.2.0', 24],
+  ['192.88.99.0', 24],
+  ['192.168.0.0', 16],
+  ['198.18.0.0', 15],
+  ['198.51.100.0', 24],
+  ['203.0.113.0', 24],
+  ['224.0.0.0', 3],
```

**@vzakharov (human)** — 2026-12-19T12:06:54Z

what's that and why is it hardcoded?

---

<a id="t11"></a>

### `src/island-backend/scripts/lib/desktop.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-19T12:09:42Z

need docstrings for functions

---

<a id="t12"></a>

### `src/island-backend/scripts/lib/flight.ts`:65 — unresolved

```diff
@@ -0,0 +1,312 @@
… 61 lines elided …
+  invite: z.uuid().nullable(),
+});
+
+function cloudflare(io: Runtime, env: z.infer<typeof settings>) {
```

**@vzakharov (human)** — 2026-12-19T12:10:21Z

this too -- swipe for other major functions where no docstrings were added

---

<a id="t13"></a>

### `src/island-backend/scripts/container.sh`:1 — unresolved

**@vzakharov (human)** — 2026-12-19T12:12:47Z

just for my education, what's a vulkan and why do we need it?

---

<a id="t14"></a>

### `src/island-backend/scripts/native.py`:4 — unresolved

```diff
@@ -0,0 +1,185 @@
+# /// script
+# requires-python = ">=3.11"
+# dependencies = ["aiortc==1.17.2", "av==19.1.0", "websockets==16.1.1"]
+# ///
```

**@vzakharov (human)** — 2026-12-19T16:31:51Z

is this some standard notation? just curious

---

## Timeline (status, references, and other events)

- **2026-12-18T13:43:43Z** @vzakharov cross-referenced this pull request from [#311 chore: register the manual Island flight workflow](https://github.com/vzakharov/vovazakharov.com/pull/311).
- **2026-12-18T14:47:07Z** @vzakharov cross-referenced this pull request from [#312 chore: enable container flights and availability retries for Island](https://github.com/vzakharov/vovazakharov.com/pull/312).
- **2026-12-18T18:53:39Z** @vzakharov — _base_ref_force_pushed_
- **2026-12-18T19:22:06Z** @vzakharov cross-referenced this pull request from [#313 chore: use the NVIDIA WebGPU fix for Island containers](https://github.com/vzakharov/vovazakharov.com/pull/313).
- **2026-12-18T20:19:05Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/309#pullrequestreview-6417496741.
- **2026-12-18T20:20:39Z** @vzakharov renamed from «feat(vova): stream Island to a guest from a rented GPU» to «feat: stream Island to a guest from a rented GPU».
- **2026-12-19T08:48:31Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/309#pullrequestreview-6422616510.
- **2026-12-19T08:51:46Z** @vzakharov renamed from «feat: stream Island to a guest from a rented GPU» to «feat: share an Island flight from one rented GPU».
- **2026-12-19T08:54:01Z** @vzakharov cross-referenced this pull request from [#315 chore: launch Island flights from the latest preview branch](https://github.com/vzakharov/vovazakharov.com/pull/315).
- **2026-12-23T14:52:27Z** @vzakharov marked this pull request ready for review.
- **2026-12-23T14:53:10Z** @vzakharov renamed from «feat: share an Island flight from one rented GPU» to «feat(vova): share an Island flight from one rented GPU».
- **2026-12-23T15:02:11Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/309#pullrequestreview-6423387728.
