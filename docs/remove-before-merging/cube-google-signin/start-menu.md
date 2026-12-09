# The Cube's start menu — brief for the cloud session

Google's brand verification of the cube's sign-in failed on five issues (listed in `google-cloud-setup.md` § "Result"). Three of them come from one fact: the Branding home page is `https://vovazakharov.com`, Вова's CV, which never mentions the app. The fix Вова chose is a start menu at `/cube` that becomes the home page Google checks. You build it; the local session did the console side.

## What a crawler must find

Google's checker reads the page's HTML, not the WebGPU canvas. Today `https://vovazakharov.com/cube` serves 20 characters of text, its title. So the menu is **DOM text in the static export**, rendered at build time rather than only after JS and WebGPU come up, and styled as a game — Вова: «still stylized as a game, not a boring html». A browser with no WebGPU still gets the menu.

## Decisions (Вова's, 2026-12-09)

- **Name: "The Cube"**, exactly — the page's `<title>`, the menu's title, and the consent screen's app name, which is already renamed to "The Cube". The page gets a description of its own; today it inherits the CV's.
- **English only.**
- **Play** runs the current intro sequence.
- **Sign in** with the Google button, with one line on why: what an account keeps for you (rooms, wallet). Google asks that the reason for requesting user data be stated openly.
- **Continue** for a signed-in player, skipping the intro.
- **Not overt.** On the idea of a visible "a shared world on an island where…" line: «let's not be that overt».
- **About**, closed by default, its text in the HTML all the same — «can we put it behind About but in a way that still is visible inside the html (i.e. via css)?» Yes: a `<details>`/`<summary>`, or a panel CSS hides, always rendered, never mounted on click. The About text is where the purpose is said plainly, since the menu itself says little.
- **Privacy** link to `/legal/privacy`, quiet, in the menu's foot.
- **A way back to vovazakharov.com** — «(c) somewhere, but not too in-your-face».
- **No settings** — «no need at this point».

## The privacy policy

`sites/vova/public/legal/privacy.md`, live on `main` since #303 — merge `main` in to have it. It needs a Google-specific section: what the app takes from a Google account (ID, name, email), what each is used for, how long it is kept, and a statement that use of data received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements. Change the Cloudflare and browser-storage lines if the Worker's design changes what is kept where.

## DNS for Search Console

The local session added `vovazakharov.com` as a Domain property in Search Console under vzakharov@gmail.com, unverified. It wants this TXT record at the domain's root:

```
google-site-verification=hTA6M7JCr128WzebhSeUpi3hHGEmbsZHDl8EmDOEN_k
```

Add it through Porkbun's API — this session has `PORKBUN_API_KEY` and `PORKBUN_SECRET_API_KEY`; `.claude/skills/stand-up-site/SKILL.md` § "Step 2" carries the API and its preconditions. Leave every other record alone. Then say so, so Вова or a local session presses Verify in Search Console. Google wants 24 hours after verification before branding is retried.

## Then, on the console (Вова or a local session)

Once the menu is deployed — merge is deploy — set the Branding home page to `https://vovazakharov.com/cube` and press "I have fixed the issues" on the Branding page.
