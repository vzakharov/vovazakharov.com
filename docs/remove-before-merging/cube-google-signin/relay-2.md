# Relay 2 — the Mac session: Google console, logo, privacy policy, start-menu brief

Written by the local Mac session ("Cube desk"), which worked the Google Cloud
Console through Ardia while the cloud session ("Cube sign-in") wrote code. Parked
by the keepalive's last wake, not by the operator.

## Standing constraints

- Chat replies in English — «english pls» (asked whether it holds for every
  session; never answered, so the operator file is unchanged).
- Carried from `relay-1.md` § "Standing constraints": no payment provider whose
  KYC may ask for proof of residential address; «не отнимай у меня право
  подумать пожалуйста 🙂»; the muthur sync offer is not made again.
- «just to be clear, no need to re-polish after that» — said of the cube link
  added to the privacy PR after its polish; that PR is merged.

## The conversation

1. **Operator:** `/from-branch claude/cube-google-signin (local session for local stuff; use Ardia CLI)`,
   then «see docs/remove-before-merging/cube-google-signin/google-cloud-setup.md».

   **Agent:** Attached on the Mac and began the brief's Console steps through
   Ardia.

2. **Operator:** «english pls»

   **Agent:** Switched to English; asked whether that holds for every session.

3. **Operator:** «hold on a sec, you sure you're working under my personal
   google account?»

   **Agent:** Confirmed the console was signed in as vzakharov@gmail.com.

4. **Operator:** «ah, ok, go on»

   **Agent:** Created project `vovazakharov-cube`, the consent-screen branding,
   and the Web client `cube` with five JavaScript origins; committed the client
   ID to the brief's Result (9402aa3a4). Publishing stayed blocked for want of
   a privacy-policy link.

5. **Operator:** «let's whip up a logo», then «I'm thinking the cube with the
   halving stripes, like we have it on the island»

   **Agent:** Drew an isometric cube with the halving floor bands
   (`tmp/cube-logo/cube_logo.py`, gitignored).

6. **Operator:** «let's remove the background for the logo. also, what do you
   mean "wait"? let's ship it»

   **Agent:** Made it transparent and uploaded it to Branding.

7. **Operator:** «I wonder how just a side view (square) would look», then «i
   want to compare»

   **Agent:** Drew a face-on square view (`cube_side.py`) and a side-by-side
   comparison, and asked which.

8. **Operator:** «yeah I think the side one is more enigmatic» (picked "B ·
   side"); «Yes, agree» to Google's User Data Policy question.

   **Agent:** Uploaded the side view (`cube-side-120.png`).

9. **Operator:** «ship a privacy page under public (we have a flow to publish
   bypassing usual CI), then we'll have it done properly by the time this
   merges», then mid-turn «add also dchest@gmail.com».

   **Agent:** Added dchest@gmail.com as a test user. Built a stopgap
   `/privacy/` page on branch `claude/privacy-policy`; its branch deploy was
   refused, because the `github-pages` environment allows only `main`.

10. **Operator:** «well at this point let's open a PR for a proper privacy
    policy, build & ship it»

    **Agent:** Replaced the stopgap with a `legal` content collection on vova
    (`/legal/privacy`), opened PR #303, ran polish, vet green, attested.

11. **Operator:** «I feel like a link to cube is in order when we talk about
    it», then «just to be clear, no need to re-polish after that».

    **Agent:** Linked "The cube" to `/cube` and added an in-browser storage
    section; did not re-polish.

12. **Operator:** «Merge it»

    **Agent:** Squash-merged #303 as d90f25140, waited for the deploy, confirmed
    `/legal/privacy` live, pointed Branding's privacy link at it, and pressed
    Publish app: the app went **In production**. The "Verify branding" click
    was denied to the agent by auto mode.

13. **Operator:** «I clicked the button», then mid-turn «wtf are these issues
    lol "your home page is behind a login page"».

    **Agent:** Read the five branding-verification issues into
    `google-cloud-setup.md` § "Result", and explained that three are one
    problem: the Branding home page is the CV, which never mentions the app.
    Asked whether to fix them.

14. **Operator:** «okay, so let's say we make /cube open with like a start menu
    (still stylized as a game, not a boring html), where "play" leads to the
    current intro sequence. what else would we need there?»

    **Agent:** Said the menu must be DOM text in the static export, since
    Google's checker cannot read the canvas, and listed: a title matching the
    app name, a visible line saying what it is, why it asks for sign-in, a
    Privacy link, Sign in / Continue, settings, a way back to vovazakharov.com,
    Search Console, and a Google section in the policy. Asked for the name and
    the language.

15. **Operator:** answered item by item —
    - to "A visible line saying what it is": «let's not be that overt»
    - to keeping it off an About click: «can we put it behind About but in a
      way that still is visible inside the html (i.e. via css)?»
    - to "Why it asks for Google sign-in": «ok»
    - to "Settings": «no need at this point»
    - to "A way back to vovazakharov.com": «(c) somewhere, but not too
      in-your-face»
    - to "Sign in / account … Continue": «ok»
    - to the policy's Google section: «ok»
    - to Search Console: «the cloud session has PORKBUN_API_KEY and
      PORKBUN_SECRET_API_KEY»
    - to the name: «The Cube»
    - to the language: «English only»
    - and «pass this all to the cloud session, it's the one who'll be building
      it»

    **Agent:** Added `vovazakharov.com` as a Search Console Domain property,
    renamed the consent-screen app to "The Cube", wrote
    `start-menu.md` (265b96adf) and sent the cloud session a message pointing at
    it. (verbatim in Last agent turn)

## Intent

Google sign-in for The Cube, on a consent screen Google shows with its logo and
name. Sign-in already works for any Google account; what remains is passing
branding verification, for which the operator chose a start menu at `/cube` as
the home page Google checks, built by the cloud session, not this one.

## Decisions

- **Personal account.** Everything Google-side is on vzakharov@gmail.com,
  project `vovazakharov-cube`.
- **Side-view logo** over the isometric one — «more enigmatic».
- **A `legal` content collection** over a standalone HTML page: the stopgap's
  branch deploy was refused, and the operator asked for «a proper privacy
  policy». Unprinted, unfed, unbylined, not home-indexed.
- **Publishing before verification.** Publishing is what lets any Google account
  sign in; the logo only adds a branding review, and until it passes the
  consent screen shows neither logo nor name.
- **The start menu as Google's home page** over pointing it at the CV — the
  three home-page issues all come from the CV saying nothing of the app.
- **"The Cube", English only**, About closed but present in the HTML, no
  settings, a quiet (c) back to vovazakharov.com.

## Errors and dead ends

- Deploying `claude/privacy-policy` by `workflow_dispatch` failed at
  `deploy-vova`: the `github-pages` environment allows only `main`.
- "Publish app" stays disabled without a privacy-policy link.
- Auto mode denied the agent's click on "Verify branding"; the operator pressed
  it.
- Branding verification's first pass failed with five issues, listed in
  `google-cloud-setup.md` § "Result".

## State

- Branch `claude/cube-google-signin`, head ad0becdeb before this summary's
  commit, no PR on it (`gh pr list --head claude/cube-google-signin --state all`
  returns none).
- Since the brief, the cloud session pushed the start menu and more on this
  branch: `87b0e7ff2` "open /cube on a start menu titled The Cube", `8c27d7212`
  "say how long the cube keeps Google data, and Limited Use", `b657b840f` "keep
  only the Google account's ID, and rework the menu's words", `010588ab4` "open
  About as a window, and let search engines index /cube", `ad0becdeb`, plus
  `cdb46ed2c` "sign in with Google instead of a key file". This session has not
  reviewed any of it.
- PR #303 merged as d90f25140; `/legal/privacy` live.
- Google Auth Platform: In production; app name "The Cube"; privacy link
  `https://vovazakharov.com/legal/privacy`; home page still
  `https://vovazakharov.com`; test users vzakharov@gmail.com and
  dchest@gmail.com; branding verification failed, not re-requested.
- Search Console: Domain property `vovazakharov.com` added, unverified. Whether
  the cloud session added the TXT record via Porkbun is unchecked:
  `dig +short TXT vovazakharov.com` shows it.
- Nothing running: no CI watch, no subscription; the keepalive watcher has
  exited.
- Estimate: 2.5 h middle developer (Google Auth Platform setup across branding,
  audience, client, publishing and Search Console, plus a new content collection
  routed on vova and taken through vet, review and merge) + 1 h middle designer
  (a small brand mark drawn from an existing in-game look, with two variants
  rendered and compared) + 1 h middle copywriter (a privacy policy that must
  state data handling accurately in plain words, revised once after review).
  No remainder handed on: the menu is the cloud session's.

### Watches

(none)

## Pointers

- `docs/remove-before-merging/cube-google-signin/google-cloud-setup.md` —
  client ID, console state, the five verification issues.
- `docs/remove-before-merging/cube-google-signin/start-menu.md` — the menu brief
  and the operator's decisions; the Search Console TXT value.
- `docs/remove-before-merging/cube-google-signin/relay-1.md` — the cloud
  session's own summary.
- `sites/vova/public/legal/privacy.md` — the policy.
- Logo sources: `tmp/cube-logo/` on the Mac checkout only (gitignored); the
  uploaded file is `cube-side-120.png`.
- Transcript (local):
  `/Users/vova/.claude/projects/-Users-vova-Documents-GitHub-vovazakharov-com/0317960e-d484-4f47-9316-c14e04c33ef2.jsonl`

## Next step

Wait for the operator. When the menu is deployed (merge is deploy) and the TXT
record is live, the console steps left are: press Verify in Search Console, set
the Branding home page to `https://vovazakharov.com/cube`, wait the 24 hours
Google asks after domain verification, then "I have fixed the issues" on the
Branding page — through Ardia on the Mac, or by the operator.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
API Error: Connection lost mid-response. The response above may be incomplete.

The cloud session is reachable as "Cube sign-in". Before writing its brief, I'm checking whether vovazakharov.com is already verified in Search Console, because that decides what DNS work it gets.

I have the TXT record. It's meant to be public, since it sits in DNS. Next I'm renaming the consent-screen app to "The Cube", so it matches the name the menu will show.

The name is saved. Now writing the cloud session's brief as a file on the cube branch, with your decisions in your own words, then pointing the session at it.

I've handed the start menu to the cloud session [Cube sign-in](#local_0cff1f). It hasn't confirmed it read the message yet, because cloud sessions don't report back on their own.

The full brief is at `docs/remove-before-merging/cube-google-signin/start-menu.md` on the cube branch, and it's pushed. It quotes your decisions in your own words:
- The name is "The Cube", in English only.
- The menu has Play, Continue and Sign in, plus a one-line reason for signing in.
- About is closed by default but its text is always in the page's HTML.
- There's a quiet Privacy link and a small (c) link back to vovazakharov.com.
- No settings.

The cloud session's jobs:
- **Build the menu** as real page text in the static build, styled like a game, so Google's checker can read it.
- **Add a Google section to the privacy policy** covering what the cube takes from a Google account, what for, how long it's kept, and the Limited Use statement.
- **Add the Search Console DNS record** through Porkbun with its API keys. The record's value is in the brief.

What I did on the console side:
- Renamed the consent-screen app from "vovazakharov.com" to "The Cube", so it already matches the menu.
- Added vovazakharov.com to Search Console under vzakharov@gmail.com. It stays unverified until that DNS record is live.

**Left for you or a local session**, once the menu is deployed:
- Press Verify in Search Console.
- Set the Branding home page to `https://vovazakharov.com/cube`.
- Wait the 24 hours Google asks for after verifying the domain, then press "I have fixed the issues".
```
