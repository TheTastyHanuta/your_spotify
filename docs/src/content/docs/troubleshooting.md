---
title: Troubleshooting
description: Fixes for login errors, missing songs, stuck imports and Spotify's rate limits.
---

If your problem isn't listed here, `docker compose logs server` often says what is wrong. You can also [open an issue](https://github.com/TheTastyHanuta/your_spotify/issues/new/choose).

## Installing and logging in

### The login fails with "INVALID_CLIENT: Invalid redirect URI"

The redirect URI in the [Spotify dashboard](https://developer.spotify.com/dashboard) has to be exactly your `API_ENDPOINT` followed by `/oauth/spotify/callback`. Compare them character by character:

- `http` or `https`, and the port, must match.
- `API_ENDPOINT` must not end with a slash.
- A local IP address over `http://` is never accepted. See [Choose how you open it](/your_spotify/install/#1-choose-how-you-open-it).

### The web app can't reach the server

Open your `API_ENDPOINT` in the browser on the same device. It should show `Hello !`. If it doesn't, the server isn't running or the address can't be reached from there. With an SSH tunnel, check that it is still open.

### You are logged out all the time

With a reverse proxy, the web app and the API have to be [under the same domain](/your_spotify/reverse-proxy/#choose-the-addresses).

### The mongo container keeps stopping

If `docker compose logs mongo` shows "Illegal instruction", or the container exits with code 132, your processor is too old for current MongoDB versions. On a new installation, use `image: mongo:4.4.18`. See [the note for older hardware](/your_spotify/install/#3-start-the-containers).

If it exits with code 139, you may have a version of MongoDB 8 that [crashes on newer Linux kernels](https://github.com/docker-library/mongo/issues/762), for example on a Raspberry Pi 5. Get the current one with `docker compose pull mongo`, then run `docker compose up -d`.

## Recording

### New songs no longer show up

New songs can take up to 10 minutes to appear. If they are still missing after that, check these:

- **The server isn't running.** `docker compose ps` should list `server` and `mongo` as running.
- **Spotify ended the app's access.** This happens about six months after you last logged in with Spotify, or when you revoke it in your Spotify account. Choose **Reconnect** under **Settings → Account → Spotify connection**. The app also reminds you before and after it happens.
- **Spotify blocks the app.** A message at the top of the page then shows when the block ends. See [Spotify blocks the app](#spotify-blocks-the-app).
- **Recording is turned off** with [`DISABLE_POLLING`](/your_spotify/environment-variables/#spotify-requests).

### Some songs are missing or have the wrong time

First, rule out these causes:

- On the **History** page, uncheck **Only this period** to see listens outside the selected period.
- Under **Settings → Statistics**, check **Blacklisted artists** and **Removed listens**.

Otherwise, the reason is usually Spotify, which doesn't tell apps about every play. Songs you skipped or stopped, and songs from a private session, are often left out. Sometimes it also reports a song minutes or hours before or after you played it.

To fix this, request your **Extended streaming history** and [import it](/your_spotify/import/). The import adds missing plays of at least 30 seconds and corrects times. A few plays may still be recorded twice or keep a wrong time.

After the import, the server log lists stored listens that the export doesn't have, up to 100 of them, with times in UTC. Not all of them are wrong, so check them before you [remove any](/your_spotify/dashboard/#remove-a-wrong-listen).

## Imports

- **An import is stuck, paused or waiting:** see [If the import is stuck](/your_spotify/import/#if-the-import-is-stuck).
- **An import failed:** see [If the import fails](/your_spotify/import/#if-the-import-fails).
- **The upload fails behind a reverse proxy,** often with the error `413`: see [Allow large uploads](/your_spotify/reverse-proxy/#allow-large-uploads).

## Spotify blocks the app

Spotify limits how many requests an app may send, without saying how many. Above that, it blocks the app, sometimes for most of a day. The app shows when the block ends.

**What to do:** wait. Your statistics stay available as long as you are logged in, and imports continue on their own. Logins don't work until the block ends. If you play more than 50 songs during a block, some of them can be missing.

**If it happens often,** look under **Settings → Spotify API** for what sends the most requests, then try one of these:

- **Lower the daily request budget** on the same page. The default is 4,500 requests. Imports and the duplicate song lookup slow down so that all requests together stay at about 90% of it, and they stop for a while when it is used up. Recording and the pages you open are never held back.
- **Raise [`SPOTIFY_API_DELAY_MS`](/your_spotify/environment-variables/#spotify-requests)** to leave more time between all requests.

You can also raise the budget to import faster, but then Spotify is more likely to block the app.
