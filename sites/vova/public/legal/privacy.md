---
description: What vovazakharov.com and the cube keep about you, why, and how to have it deleted.
date: 2026-12-12
author: vova
---

# Privacy policy

This is my personal site. Reading it needs no account, and the only thing I record about a visit is the statistics below. [The cube](/cube), the shared 3D world on this site, is where an account comes in, and most of this page is about it.

## Visit statistics

I count visits with my own copy of [Umami](https://umami.is), hosted at stats.vovazakharov.com. It sets no cookies and records the page viewed, the site you came from, your browser and device type, and your country. It keeps no IP address and builds no profile of you.

The site itself is served by GitHub Pages, and GitHub logs the IP address of every visitor for security, whether or not you have a GitHub account. That is under [GitHub’s own privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

## Signing in to the cube with Google

When you sign in to the cube with Google, the cube asks Google for one thing, the `drive.appdata` permission: a hidden folder in your Google Drive that only the cube can open, and which cannot see any of your own files. The cube keeps one file there, `cube.json`, holding a random key it made for you. Your key lives in your Drive and nowhere else, so it is in your hands.

Google hands the page a token that opens that folder. The page sends it to the cube’s server, which asks Google whether the token was issued to the cube and asks Google Drive for one thing about whose Drive it opens: your Google account’s ID, a number, without your name or email address. The site cannot read your mail, contacts or anything else in your Google account, and it never sees your password.

The sign-in button is the cube’s own, so Google hears nothing from the cube until you press it. What Google does with your sign-in is under [its own privacy policy](https://policies.google.com/privacy).

The cube’s use and transfer of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.

## Your player ID

The cube’s server mixes your Google account ID, your key and a secret only the server knows into your player ID. That ID is what the cube keeps your cubles and rooms under and what other players see. Cubles are the cube’s own money: they buy rooms in it, and they can be neither cashed out nor handed to another player. Nothing in the ID leads back to your Google account, and without your key nobody, me included, can make it again.

To know which key is yours, the server keeps an account record. It is filed under a code made from your Google account ID and the same secret, and holds a fingerprint of your key, the fingerprints of keys you retired, and whether the account is banned. It holds no name, email address or Google account ID.

The cube’s account window shows you your player ID. Your cubles and rooms are still kept in your browser for now, under that ID.

The cube’s server runs on [Cloudflare Workers](https://www.cloudflare.com/privacypolicy/), and the account record is stored there. Cloudflare also keeps a log of each request your browser makes to that server, your IP address included, for up to 7 days, so that when something breaks I can see what happened.

## In your browser

The site remembers your choice of light or dark theme in your browser’s local storage, and the cube keeps there whether its map is open and whether you walk or run. Once you sign in, it keeps your player ID, your cubles and your rooms there too. It all stays on your device until you clear the site’s data in your browser.

## Who else sees it

Only the services named above, which the site needs to run. Nothing about you is sold, rented or shared beyond them.

## Deleting it

“Delete my data” in the cube’s account window deletes your key from your Drive and retires its fingerprint on the server. From then on nobody can make your player ID again, so whatever stays in the world under it belongs to no one anybody can name, you included: there is no getting it back. Your next sign-in starts you over with a new key and a new ID.

You can also delete the key yourself, in Google Drive’s settings under “Manage apps”, by deleting the cube’s hidden app data. That has the same effect on your player ID, though the server only learns the key is gone when you next sign in.

The account record outlives a deletion, because it is what stops a retired key from being used again and keeps a ban in place; it holds nothing more than the fingerprints and that ban. Clearing the site’s data in your browser deletes what the cube keeps there. You can cut the site off from your Google account at any time, under [third-party connections](https://myaccount.google.com/connections). For a question about your data, or a request none of this covers, write to me at [vzakharov@gmail.com](mailto:vzakharov@gmail.com).

## Changes

When this page changes, the date at the top changes with it.
