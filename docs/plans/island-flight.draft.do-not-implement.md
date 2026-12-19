> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source while this file is named `*.draft.do-not-implement.md` — prep and spikes go in `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md` and delete this banner (quoting the go-ahead in the commit) *before* touching code.

# Share an Island flight for the life of its lease

- [ ] Keep one random invite for the flight, including refresh, failed negotiation and a period with no guests. Reject stale or unrelated links and keep the original deadline.
- [ ] Give each guest a server-assigned peer ID. Route offers, answers and candidates only between that guest and the renderer. A guest leaving must never stop the host or another guest.
- [ ] Share the existing scene and one native H.264 encode. Give each guest an independent WebRTC sender and bounded buffering. Start late arrivals on a keyframe.
- [ ] Combine held controls per peer, expire stale input and keep world and time changes from being overwritten by idle clients.
- [ ] Preserve the guest fragment, offer a retry and explain sharing in the email and lobby. Keep host credentials private. Keep Cancel workflow and the existing lease watchdog.
- [ ] Verify with local WebSockets, native video decoding, multiple simultaneous guests, controls and reconnects. Record the pinned revision separately from source on main.

## DRY notes

Use the existing room, ICE setup, capture pipeline, packet pacing and input validation. One host socket multiplexes private negotiations, so a second guest needs bandwidth and a peer connection but no second GPU or game. Browser-only hosting reuses its capture track. No new service or credentials.

The optional stop control was withdrawn. The owner already has Cancel workflow.
