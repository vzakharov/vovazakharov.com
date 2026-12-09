# Google sign-in setup — brief for the local session

The cube (`src/cube/`, served on vovazakharov.com) is replacing its key-file login with Google sign-in. The page uses Google Identity Services' ID-token flow: Google's button hands the browser a signed ID token, the page reads the account's `sub` and name from it, and a Cloudflare Worker will later verify that token against Google's public keys. That flow needs only a **Web client ID** — no client secret, no redirect URI.

This brief is for a Claude Code session on Вова's Mac, run under Remote Control, which does the Google Cloud Console part in a browser. The code change happens on this same branch in the cloud session; the two do not touch the same files.

## What to create

1. **A project** at console.cloud.google.com — new, e.g. `vovazakharov-cube`, unless Вова names an existing one.
2. **Google Auth Platform → Branding**: app name `vovazakharov.com`, user support email and developer contact email Вова's choice. Home page `https://vovazakharov.com`. Leave the logo empty: a logo triggers brand verification. Leave the privacy-policy link empty for now; the site has no such page yet, and with basic scopes Google does not demand one to publish.
3. **Audience**: External. Publish the app (In production) — while it is in Testing, only listed test users can sign in.
4. **Data access**: the default non-sensitive scopes only — `openid`, `email`, `profile`. Nothing else, so no Google review.
5. **Clients → Create client → Web application**, named `cube`. **Authorized JavaScript origins**, exactly these:
   - `https://vovazakharov.com`
   - `https://preview.vovazakharov.com`
   - `https://preview2.vovazakharov.com`
   - `http://localhost`
   - `http://localhost:3000`

   Google requires both `localhost` forms for local testing. **No authorized redirect URIs.**

## What to hand back

The **client ID**, `<digits>-<hash>.apps.googleusercontent.com`. It is public — it ships in the page — so write it into the section below, commit and push to `claude/cube-google-signin`.

**Do not record the client secret** the console shows on creation, anywhere: this flow never uses it.

## Result

- Project: `vovazakharov-cube`, on vzakharov@gmail.com. Branding as above,
  plus `vovazakharov.com` as its authorized domain, which the home-page link
  requires.
- Client ID: `18246550828-o6nqegsrcase97uu6v1hmcb24ogim57n.apps.googleusercontent.com`
  (Web application `cube`, the five origins above, no redirect URIs).
- Privacy policy: https://vovazakharov.com/legal/privacy, live on `main` since
  #303, and set as the Branding page's privacy-policy link. It says the cube's
  data sits on Cloudflare and partly in the browser's local storage; the page
  this branch adds should change it if that stops being true.
- Logo: the side of the island cube, face-on, its halving floor bands with
  glowing seams, 120 px. Its source is not in the repo.
- Publishing status: **In production** — any Google account can sign in.
  Test users `vzakharov@gmail.com` and `dchest@gmail.com` stay listed.
- Branding verification: **failed its first, automated pass** (2026-12-09).
  Until it passes, the consent screen shows neither the logo nor the app name;
  sign-in works regardless. Google listed five issues, all against the home
  page URL `https://vovazakharov.com` and the app name `vovazakharov.com`:
  1. The domain is not verified as Вова's — wants a Google Search Console
     property for vovazakharov.com, then 24 hours before retrying.
  2. The privacy policy "does not have sufficient content" — it should say
     plainly what Google user data the app takes, what for, how long it is
     kept and that it is used under Google's Limited Use rules.
  3. The home page is "behind a login" and 4. "does not explain the purpose of
     your app" — the site's home is Вова's CV page, which says nothing of the
     cube.
  4. The app name does not match the name on the home page.
     The fix is a public page for the cube that names it as the app is named,
     says what it is and links the privacy policy, set as the Branding home page,
     plus the Search Console property, plus a fuller policy; then "I have fixed
     the issues" on the Branding page.

## Optional, same sitting: Cloudflare

The Worker that will verify the token runs on Cloudflare (Worker + one Durable Object per world, the design in `docs/remove-before-merging/cube-payments-gx5cag/relay-2.md`). No Worker code exists yet, so all there is to do now is have an account: sign up at dash.cloudflare.com if Вова has none, and on the Mac run `pnpm dlx wrangler login` once so later deploys from this checkout are authorised. Record here only whether that was done — never a token.

- Cloudflare account ready:
