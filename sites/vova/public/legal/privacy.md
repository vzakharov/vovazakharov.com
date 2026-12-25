---
description: What vovazakharov.com and the cube keep about you, why, and how to have it deleted.
date: 2026-12-25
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

The cube’s server mixes your Google account ID, your key and a secret only the server knows into your player ID. That ID is what the cube keeps your cubles and rooms under and what other players see. Cubles are the cube’s own money: they buy rooms in it, and they can be neither cashed out nor handed to another player. Nothing in the ID leads back to your Google account, and without your key nobody, me included, can make it again. It is pseudonymous: it stands for you without naming you, and what you do in the cube gathers under it.

To know which key is yours, the server keeps an account record. It is filed under a code made from your Google account ID and the same secret, and holds a fingerprint of your key, the fingerprints of keys you retired, and whether the account is banned. It holds no name, email address or Google account ID.

The cube’s account window shows you your player ID. While you are in the cube, others near you see your body and where it goes, and once you leave, your body stays standing where you left it until you come back and move, or delete your data. The cube doesn’t tell them which player ID is yours, but they can work it out, as the next part says.

## What is public

The cube is one world for everybody, so what lasts in it is public: your player ID, how many cubles you have, what you carry, the rooms you bought, with your ID on their signs, the matches, pens and paper you took, the mannequins you set alight, and which restrooms you pinned a drawing in. For each of these things the list says which player ID paid, how much and when, so that a purchase could be undone if it ever had to be. It therefore also tells where in the cube that player was at that moment, and, while a mannequin of theirs is out, that it may be after them. The server tells it to anyone who asks, as it stands at that moment, and once a night a copy goes into [this site’s repository](https://github.com/vzakharov/vovazakharov.com), which is public and keeps its earlier versions.

A drawing you pin hangs there for everybody, so don’t put on it what you wouldn’t want seen. The server gives its lines to anyone who asks, and the nightly copy leaves them out: it says that you pinned a drawing in that room, and not what is on it.

So somebody who sees you buy a room, take matches or set a mannequin alight can look up who paid for it, and learn which player ID is yours. From then on they can look up all of the above about it, night by night, and so can anyone you tell your ID to. It stops at the ID: nothing public leads from it to your name, your email address or your Google account.

The server keeps a few more things about your ID and publishes none of them: the days you were given cubles for coming by, where in the cube you last were, when you last paid the tax on teleporting, whether you died there and have yet to see it, and what the mannequins you set alight are up to.

The cube’s server runs on [Cloudflare Workers](https://www.cloudflare.com/privacypolicy/), and the account record is stored there. Cloudflare also keeps a log of each request your browser makes to that server, your IP address included, for up to 7 days, so that when something breaks I can see what happened.

## In your browser

The site remembers your choice of light or dark theme in your browser’s local storage, and the cube keeps there whether its map is open and whether you walk or run. What you draw stays there too, and goes nowhere else until you pin it. Once you sign in, it keeps your player ID there too, and a session that signs you in again for up to 30 days after your last visit. It all stays on your device until you clear the site’s data in your browser.

## Who else sees it

Only the services named above, which the site needs to run. Nothing about you is sold, rented or shared beyond them.

## Deleting it

“Delete my data” in the cube’s account window deletes your key from your Drive, retires its fingerprint on the server and signs you out everywhere. It also takes you out of the world: your cubles and all you carry are gone, your rooms go back on sale, what you took lies where it lay, the drawings you pinned come off the walls and are deleted, the mannequins you set alight go home, and your body is no longer there. The server drops everything it kept about your ID and did not publish.

The public list then says of each of those things only that it is as it was before anybody changed it, or, of a mannequin still on its way home, that it is out, but no longer who lit it. Your old ID stays on the list for your cubles and what you carried, with nothing under it. The copies already in the site’s repository keep what they said that night, your ID with its balance, its rooms and what it paid for included. Nobody can make that ID again, so they lead to no one anybody can name, and there is no getting any of it back, for you either. Your next sign-in starts you over with a new key and a new ID.

You can also delete the key yourself, in Google Drive’s settings under “Manage apps”, by deleting the cube’s hidden app data, but use the button instead if you can. If you have already deleted the key, the button still works in any browser where you are signed in to the cube. Once you are signed in nowhere, neither you nor the server can tell which player ID was yours, so your cubles, your rooms and your body stay in the world under it for good.

The account record outlives a deletion, because it is what stops a retired key from being used again and keeps a ban in place; it holds nothing more than the fingerprints and that ban. Clearing the site’s data in your browser deletes what the cube keeps there. You can cut the site off from your Google account at any time, under [third-party connections](https://myaccount.google.com/connections). For a question about your data, or a request none of this covers, write to me at [vzakharov@gmail.com](mailto:vzakharov@gmail.com).

## Changes

When this page changes, the date at the top changes with it.
