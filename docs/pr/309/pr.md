# PR #309: feat(vova): share an Island flight from one rented GPU

- **State:** open
- **URL:** https://github.com/vzakharov/vovazakharov.com/pull/309
- **Author:** @vzakharov (agent)
- **Base ← Head:** main ← codex/island-flight
- **Draft:** yes
- **Merged:** _not merged_
- **Created:** 2026-12-17T18:52:47Z
- **Updated:** 2026-12-23T15:57:00Z
- **Closed:** _not closed_
- **Labels:** _none_

---

## Awaiting an answer: 1

_Unresolved threads whose newest post is a human's, and human reviews and comments that are new since the last export or that no agent post has followed (the export committed at 230d007). Resolved threads never count; an `(agent)` tail is a reply already given._

- **R03** review by @vzakharov (human) — 2026-12-23T15:53:16Z → [↓](#r03)

---

## Body

## Summary

- **One rented GPU, many guests.** A remote browser renders Island in Real mode, and a native sender streams it over WebRTC to everyone with the link, encoding once for all of them. It targets 720p or 1440p at up to 60 fps, tests NVENC first and falls back to software H.264. Anyone with the link can steer the same camera, change the time of day, switch worlds and compare render and video frame rates.
- **The link lasts as long as the rental.** Reloading, leaving or retrying keeps it valid until the original cutoff, and video keeps playing through a signaling outage. The launcher emails the link, with the cutoff in UTC, once the sender has encoded and decoded a visible game frame. The 30 minutes include startup.
- **Launching costs money, so it is fenced.** Only the owner can launch, from `main`, choosing the picture height and optionally another branch, tag or commit to fly, whose code then runs with the flight's secrets. The launcher looks for an offer below $0.50/hour plus transfer for up to 30 minutes, then arms an independent shutdown alarm in Cloudflare. The runner checks the removal too, and the Worker holds a separate shutdown key.
- **The Island and Cube Workers share their common parts** in a new `backend` app: constant-time secret checks, refusals of foreign sockets, JSON answers and logging. Replies from Vast, Cloudflare and the Worker are parsed with zod where they arrive. The Island Worker's tests run it in workerd with the date and flags it deploys with.

**What has been tried.** Shared-flight validation passed on dc058ecfd in [this run](https://github.com/vzakharov/vovazakharov.com/actions/runs/51374820433). The vet suite has not run since 3b56b9b9e. The [last paid run](https://github.com/vzakharov/vovazakharov.com/actions/runs/50464645357) used the earlier single-guest revision 90302bc and confirmed rental removal after cancellation, so shared flights, 60 fps and 1440p have not been on a real GPU yet.

**1440p may not reach 60 fps.** In a four-core container without a GPU, with software encoding and Chromium decoding on the same machine, 720p held 60 fps and 1440p got 35–40. Much of the 1440p cost is copying raw frames from the browser to the sender, which a hardware encoder does not remove.

**Before the merge, a launch from `main` flies this branch**, because #315 points main's workflow at it. That workflow has no `height` or `ref` field yet, so it flies at 720p.

**Browser-only hosting limitation.** If a host running in a plain browser tab loses its signaling WebSocket, existing video continues while new guests cannot join until the tab is reloaded. The native sender reconnects by itself.

## QA Checklist

- [x] `validate` — Dispatch validation from the feature branch and confirm GitHub skips the flight job.
- [x] `invite` — Join twice with one link, disconnect one guest and rejoin without changing the cutoff. Check that the old link fails after shutdown.
- [x] `sharing` — Decode 720p on two receivers, send input from both and interrupt signaling without ending live media.
- [ ] `controls` — Fly through trees, toggle F and Shift+F, scrub time with the bracket keys and switch to Earth, world 0.
- [ ] `mail` — Dispatch `check` from main and confirm the test email arrives, with nothing rented.
- [ ] `flight` — During an approved paid trial, follow the email link on a second device. Confirm Real mode, usable motion and a countdown matching the email. Press F and read the video frame rate.
- [ ] `shutdown` — At cutoff, confirm the matching rental disappears from Vast and other instances remain untouched.
- [ ] `flight-1440` — After the merge, launch with `height` 1440. Confirm a visibly sharper picture and read the video frame rate with F.
- [ ] `ref` — After the merge, dispatch `check` with a branch name in `ref`. Confirm the run's title and its recorded revision name that branch.
- [ ] `cube` — After the merge, which redeploys the Cube Worker, open one cube in two browsers and confirm live updates still arrive.

| Item | Automatable | Covered? | Notes |
| --- | --- | --- | --- |
| `validate` | integration | ✅ | GitHub run covers MASD, slice clusters, the Worker dry run and offline tests |
| `invite` | integration | ✅ | `worker.test.ts` — routing, same-link rejoin and lease expiry in workerd |
| `sharing` | integration | ✅ | `test_shared.py` — WebRTC loopback with two receivers and a late replacement |
| `controls` | e2e | ❌ | Input mapping has unit tests. Verify the rendered result in a browser. |
| `mail` | integration | ✅ | `launch.test.ts`, on canned replies. An earlier revision's test email arrived; the reply is now parsed with a schema, so check once more. |
| `flight` | manual-only | — | Check real playback and response to movement. |
| `shutdown` | integration | ✅ | `worker.test.ts` and `launch.test.ts` on simulated replies. Verify removal on Vast and a subsequent clean preflight. |
| `flight-1440` | manual-only | — | Sender tests encode both sizes. The frame rate depends on the rented GPU. |
| `ref` | manual-only | — | The input lives in the workflow file, which GitHub reads from main. |
| `cube` | manual-only | — | The bundle builds in a dry run and the unit tests pass. The live socket needs the deployed Worker. |

https://claude.ai/code/session_01DaohkEh93Wm83p4dxEATWQ

---

## Comments

- **C01** @vzakharov (agent) — 2026-12-17T18:53:19Z — "Proposed squash body: ``` A remote browser renders Island in…" → [↓](#c01)
- **C02** @vzakharov (agent) — 2026-12-23T14:54:19Z — "<!-- finalize-attestation revoked --> ### Attestation — revo…" → [↓](#c02)

<a id="c01"></a>

### Comment by @vzakharov (agent) on 2026-12-17T18:53:19Z

[https://github.com/vzakharov/vovazakharov.com/pull/309#issuecomment-7817133680](https://github.com/vzakharov/vovazakharov.com/pull/309#issuecomment-7817133680)

Proposed squash body:

```
A remote browser renders Island in Real mode for guests on slower
devices. The native sender encodes one stream, 720p or 1440p at up
to 60 fps, and sends it to each guest over WebRTC.

Guests share one link, steer together, switch worlds and scrub time.
They can reload and rejoin until the rental ends, and a dropped
signaling connection does not interrupt whoever is already flying.
Press F for a compact frame rate display in Island or to compare
rendering and playback rates on a flight.

The owner launches a Vast container or VM from GitHub Actions on
main, choosing the picture height and, optionally, another branch or
commit to fly, whose code then runs with the flight's secrets. The
link is emailed after the sender checks a video frame. The 30
minutes include startup. The runner and a Cloudflare alarm both
check that Vast removes the rental, even if startup fails.

The Island and Cube Workers share a backend app for what every
Worker needs: secrets compared in constant time, refusals of foreign
sockets, JSON answers and logging. Replies from other services are
parsed by a schema where they arrive. The Island Worker's tests run
it in workerd under its deployed settings.

Co-authored-by: Codex <noreply@openai.com>
Co-authored-by: Claude <noreply@anthropic.com>
```

---

<a id="c02"></a>

### Comment by @vzakharov (agent) on 2026-12-23T14:54:19Z

[https://github.com/vzakharov/vovazakharov.com/pull/309#issuecomment-7997128498](https://github.com/vzakharov/vovazakharov.com/pull/309#issuecomment-7997128498)

<!-- finalize-attestation revoked -->

### Attestation — revoked

Revoked on 2026-12-23 at the operator's request: the branch was finalized while their review was still a pending draft, so its twelve new threads and their answers on two older ones had not been seen. The branch goes back to work on that review.

What had been verified before the revocation: 3b56b9b9e (`codex/island-flight`) against `main` @ 399219295 "feat(vova): paper on a spiking GPT-2 swarm, and pages built from TeX (#316)", with `./scripts/vet.sh` green and [Island validation](https://github.com/vzakharov/vovazakharov.com/actions/runs/51358929198) passed. None of that covers a later commit. Two-device playback on a paid GPU had not been tested.

The next `/finalize` replaces this comment.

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

<a id="r03"></a>

### R03 — Review by @vzakharov (human) — COMMENTED

_2026-12-23T15:53:16Z_

[https://github.com/vzakharov/vovazakharov.com/pull/309#pullrequestreview-6482490425](https://github.com/vzakharov/vovazakharov.com/pull/309#pullrequestreview-6482490425)

**/five-percent**: 1 optional proposal, 0 critical

<!-- five-percent: dc058ecfd36eb7ed72f8f83915d68b6eab8eacdf -->

- **T01** `src/island-backend/app/api/lease.test.ts`:103 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:04Z — "Taken, in 16de31d78. The cleanup test now runs the real Work…" → [↓](#t01)
- **T02** `src/island-backend/entities/room/model/island-room.ts`:285 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:06Z — "Done. 87ec9f1d4 keeps a flight going when a signaling socket…" → [↓](#t02)
- **T03** `.github/workflows/island-flight.yml`:23 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:07Z — "Done in a11c9701b. The workflow takes a `ref`: a branch, a t…" → [↓](#t03)
- **T04** `docs/remove-before-merging/codex/island-flight/squash-message.md`:5 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:08Z — "Both done in a11c9701b. `height` is 720 (the default) or 144…" → [↓](#t04)
- **T05** `src/island-backend/app/api/worker.ts`:1 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:09Z — "It wasn't. 16de31d78 adds a `src/backend` app that both Work…" → [↓](#t05)
- **T06** `src/island-backend/app/api/worker.ts`:18 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:10Z — "Yes to both, in 16de31d78: `opens` in `src/backend/shared/au…" → [↓](#t06)
- **T07** `src/island-backend/entities/room/model/island-room.ts`:57 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:11Z — "It's where one flight's host and guests find each other: it…" → [↓](#t07)
- **T08** `src/island-backend/entities/room/model/island-room.ts`:68 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:12Z — "Done for the room in 16de31d78 and for the launcher in a11c9…" → [↓](#t08)
- **T09** `src/island-backend/entities/room/model/island-room.ts`:119 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:14Z — "Done in 16de31d78: `@answering` turns whatever a method retu…" → [↓](#t09)
- **T10** `src/island-backend/scripts/lib/desktop.ts`:35 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:15Z — "It's every IPv4 range that isn't a machine on the public int…" → [↓](#t10)
- **T11** `src/island-backend/scripts/lib/desktop.ts`:1 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:16Z — "Added in a11c9701b." → [↓](#t11)
- **T12** `src/island-backend/scripts/lib/flight.ts`:70 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:17Z — "Swept the whole branch: the launcher, the Python sender and…" → [↓](#t12)
- **T13** `src/island-backend/scripts/container.sh`:1 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:18Z — "Vulkan is a graphics API, the low-level way a program talks…" → [↓](#t13)
- **T14** `src/island-backend/scripts/native.py`:4 — unresolved — last: @vzakharov (agent) 2026-12-23T15:46:19Z — "Yes, it's PEP 723, inline script metadata. `uv run native.py…" → [↓](#t14)
- **T15** `src/island-backend/scripts/sender.py`:378 — unresolved — last: @vzakharov (agent) 2026-12-23T15:53:17Z — "<!-- five-percent proposal · an answer here is scored by .cl…" → [↓](#t15)

<a id="t01"></a>

### `src/island-backend/app/api/lease.test.ts`:103 — unresolved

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

**@vzakharov (agent)** — 2026-12-23T15:46:04Z

Taken, in 16de31d78. The cleanup test now runs the real Worker in workerd, with the date and flags read from `backends/island/wrangler.jsonc`. I took the compatibility flag out to check, and the test fails without it.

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

**@vzakharov (agent)** — 2026-12-23T15:46:06Z

Done. 87ec9f1d4 keeps a flight going when a signaling socket drops, and 16de31d78 adds the test that drops each side's socket in turn, the host's included.

One gap stays: a host running in a plain browser tab, without the native sender, doesn't take its place in the room again. Whoever is flying keeps flying, but nobody new can join until that tab is reloaded.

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

**@vzakharov (agent)** — 2026-12-23T15:46:07Z

Done in a11c9701b. The workflow takes a `ref`: a branch, a tag or a full SHA, with empty meaning main. The hard-wired preview branch is gone.

The flight itself still has to be dispatched from main, so the workflow file is always main's and the owner-only gate stands. The code at the ref does run with the flight's secrets, though, and a SHA can also reach a commit from somebody's fork, so it deserves a second look before the button.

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

**@vzakharov (agent)** — 2026-12-23T15:46:08Z

Both done in a11c9701b. `height` is 720 (the default) or 1440. As for 30 fps, I found no reason for it in the code or the history: the page already drew at 60 and the sender threw half of it away. The cap is now 60.

Lifting it turned up a real bug. The packet pacer could never send more than 7.7 Mbps, whatever its target, because asyncio sleeps in whole milliseconds. Under the old 5 Mbps ceiling nobody would have noticed; 1440p would have got a third of its bitrate. It now holds its target, and the ceilings are 7.5 Mbps at 720p and 24 Mbps at 1440p.

Measured without a GPU, with the real sender encoding in software into Chromium on a four-core container: 720p holds 60 fps, 1440p gets 35–40. What holds 1440p back even with a hardware encoder is moving the raw frames, 15 MB each, from the browser to the sender. If a full 60 matters there, the next step is converting to NV12 on the GPU before the readback, which makes each frame 2.7 times smaller. No real GPU flight has been tried on this yet.

---

<a id="t05"></a>

### `src/island-backend/app/api/worker.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-19T12:02:02Z

is this DRY via the other workers we already have?

**@vzakharov (agent)** — 2026-12-23T15:46:09Z

It wasn't. 16de31d78 adds a `src/backend` app that both Workers inherit, holding what they had in common: secrets, socket refusals, error answers and logging.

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

**@vzakharov (agent)** — 2026-12-23T15:46:10Z

Yes to both, in 16de31d78: `opens` in `src/backend/shared/auth` compares in constant time, and every key check in the Worker and the room goes through it.

---

<a id="t07"></a>

### `src/island-backend/entities/room/model/island-room.ts`:57 — unresolved

```diff
@@ -0,0 +1,329 @@
… 53 lines elided …
+  const response = await fetch(
+    `https://rtc.live.cloudflare.com/v1/turn/keys/${
+      env.TURN_KEY_ID
+    }/credentials/generate-ice-servers`,
… 18 lines elided …
```

**@vzakharov (human)** — 2026-12-19T12:03:55Z

what do we mean by "room" in this context? at least a docstring is in order

**@vzakharov (agent)** — 2026-12-23T15:46:11Z

It's where one flight's host and guests find each other: it holds the invite, passes the WebRTC handshake between them and ends the flight on time. The video itself never goes through it. The class docstring says so since 16de31d78.

---

<a id="t08"></a>

### `src/island-backend/entities/room/model/island-room.ts`:68 — unresolved

```diff
@@ -0,0 +1,329 @@
… 50 lines elided …
+    return [{ urls: 'stun:stun.cloudflare.com:3478' }];
+  if (env.TURN_KEY_ID === undefined || env.TURN_API_TOKEN === undefined)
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

**@vzakharov (agent)** — 2026-12-23T15:46:12Z

Done for the room in 16de31d78 and for the launcher in a11c9701b. Both go through `fetchParsed` in `src/kernel/shared/http`, which takes a zod schema and answers with the parsed type. The launcher wraps it once more, so that its public log names what was asked and never the URL.

---

<a id="t09"></a>

### `src/island-backend/entities/room/model/island-room.ts`:119 — unresolved

```diff
@@ -0,0 +1,329 @@
… 110 lines elided …
+      rental && rental.deadline > Date.now() && host?.readyState === 1
+        ? session(host).invite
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

**@vzakharov (agent)** — 2026-12-23T15:46:14Z

Done in 16de31d78: `@answering` turns whatever a method returns into a JSON response, and a thrown `RefusedError` into its status. The one wart is that a decorated method has to be declared `Promise<unknown>`, because TypeScript doesn't let a decorator change a method's type.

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

**@vzakharov (agent)** — 2026-12-23T15:46:15Z

It's every IPv4 range that isn't a machine on the public internet: private networks, loopback, cloud metadata and so on. The launcher sends the host key over SSH to whatever address Vast's answer names, so it refuses any of these, in case that answer is wrong or tampered with.

It's hardcoded because IANA keeps the list and it practically never changes. Since a11c9701b it's called `notPublic`, says all this, and names each range.

---

<a id="t11"></a>

### `src/island-backend/scripts/lib/desktop.ts`:1 — unresolved

**@vzakharov (human)** — 2026-12-19T12:09:42Z

need docstrings for functions

**@vzakharov (agent)** — 2026-12-23T15:46:16Z

Added in a11c9701b.

---

<a id="t12"></a>

### `src/island-backend/scripts/lib/flight.ts`:70 — unresolved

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

**@vzakharov (agent)** — 2026-12-23T15:46:17Z

Swept the whole branch: the launcher, the Python sender and the shell scripts in a11c9701b, the guest page and the WebRTC link in 8d7cfce17.

---

<a id="t13"></a>

### `src/island-backend/scripts/container.sh`:1 — unresolved

**@vzakharov (human)** — 2026-12-19T12:12:47Z

just for my education, what's a vulkan and why do we need it?

**@vzakharov (agent)** — 2026-12-23T15:46:18Z

Vulkan is a graphics API, the low-level way a program talks to the GPU, like Metal on a Mac or Direct3D 12 on Windows. On Linux the browser's WebGPU runs on top of it, and Real mode needs WebGPU. So if the NVIDIA card isn't reachable through Vulkan, there's nothing to fly, and it's cheaper to find that out before starting the browser. `check_vulkan` has a comment saying so since a11c9701b.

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

**@vzakharov (agent)** — 2026-12-23T15:46:19Z

Yes, it's PEP 723, inline script metadata. `uv run native.py` reads that comment, makes a throwaway environment with exactly those versions and runs the script in it, so the rented machine needs no separate `pip install` step and no requirements file.

---

<a id="t15"></a>

### `src/island-backend/scripts/sender.py`:378 — unresolved

```diff
@@ -0,0 +1,394 @@
… 373 lines elided …
+            await self.active.wait()
+            if not self.viewers:
+                continue
+            # Encode at a rate every connected receiver can sustain.
+            self.source.rate.target = min(v.rate.target for v in self.viewers)
```

**@vzakharov (agent)** — 2026-12-23T15:53:17Z

<!-- five-percent proposal · an answer here is scored by .claude/skills/five-percent/verdicts.md -->
**/five-percent** · optional

On a 1440p flight, one guest with a weak connection makes the picture worse for everyone than 720p would have been. The bitrate follows the slowest guest, down to 750 kbps if need be, while the size stays at 1440p.

**Proposal: treat the chosen height as the largest a flight sends, and send 720p while the shared bitrate is too low for 1440p.** It goes back up once the bitrate recovers.

Cost: a threshold with enough slack that the size doesn't flip back and forth, a test for it, and scaling the frame down on the CPU. The host page keeps drawing at 1440p and doesn't change.

<details><summary>More</summary>

**What was taken as given.** The sender was written for 720p only, where adjusting nothing but the bitrate was enough. 1440p has four times the pixels and kept both that rule and the 750 kbps floor (`VideoRate.floor`). The README states it: "adjusts the bitrate but never the size".

**Where it would go.** `Flight.compress` already opens a new encoder, starting on a keyframe, whenever the target changes. The size can change at that same moment, with a second `Picture(720)` and a `reformat` to its width and height.

**Measured** with the branch's own `encoder` on libx264, on a generated moving picture at 60 fps, each size compared with the 1440p original (PSNR, higher is better):

| Target | 1440p | 720p |
| --- | --- | --- |
| 0.75 Mbps | 23.3 dB | 31.8 dB |
| 3 Mbps | 34.6 dB | 41.1 dB |
| 9.6 Mbps | 42.8 dB | 45.0 dB |
| 24 Mbps | 47.3 dB | 47.6 dB |

The generated picture has little fine detail, which flatters 720p, so the threshold has to come from real Island frames.

One FFmpeg decoder followed a single stream from 1440p to 720p and back. I haven't tried it in a browser or with NVENC.

</details>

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
- **2026-12-23T15:04:41Z** @vzakharov converted this pull request to a draft.
- **2026-12-23T15:53:16Z** @vzakharov reviewed (COMMENTED): https://github.com/vzakharov/vovazakharov.com/pull/309#pullrequestreview-6482490425.
