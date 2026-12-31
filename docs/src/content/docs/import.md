---
title: Import your older history
description: Import the songs you played before you installed Your Spotify, using Spotify's data export.
next:
  link: /your_spotify/dashboard/
  label: Use the dashboard
---

Spotify only lets apps see your last 50 plays. Everything older has to come from a data export that you request from Spotify.

## 1. Request the export

Open Spotify's [privacy page](https://www.spotify.com/account/privacy/) and request one of these:

- **Extended streaming history** (recommended): everything since you created your account. Spotify can take up to 30 days to send it.
- **Account data**: only the last year. Spotify can take up to 5 days to send it.

## 2. Upload it

If you can, wait two more days after the export arrives. Spotify reports some plays late, and this gives your server time to collect them, which helps to avoid duplicates.

1. Unpack the export on your computer.
2. In Your Spotify, open **Settings → Account → Import data** and choose the type that matches your export.
3. Select the files with these names, up to 50 files of 20 MB each. Leave out the podcast and video files.
   - Extended streaming history: `Streaming_History_Audio_YYYY-YYYY_X.json`
   - Account data: `StreamingHistory_music_X.json`
4. Start the import.

A large history can take a day or longer, because the server spreads its requests to Spotify over the day. Imported listens appear while the import runs, and you can keep using the dashboard. A message at the top of the page shows the progress.

Listens that Your Spotify already recorded are recognized. A few may still be recorded twice, more often with **Account data**.

## Pause, resume or cancel

Open the menu next to the import under **Settings → Account → Import data → Import history**:

- **Pause** holds the import, also after a restart, until you choose **Resume**. It then continues where it stopped.
- **Cancel** stops the import for good and deletes its uploaded files. It appears once the import is paused or waiting.

## If the import is stuck

Look at its status under **Import history**:

- **In progress:** it is running. With a large history, the number can change slowly.
- **Waiting for Spotify:** Spotify blocks requests at the moment. The import continues on its own a few minutes after the time shown, and then sends its requests more slowly. Without a time, Spotify can't be reached: the import tries again every few minutes.
- **Waiting for the daily request budget:** the server has used up its [requests for the day](/your_spotify/troubleshooting/#spotify-blocks-the-app). The import continues on its own.
- **Paused:** someone paused it. Choose **Resume**.
- **Failed:** see below.

While an import waits, other parts of the app also call it "paused". You only have to do something if the status in **Import history** is **Paused** or **Failed**.

## If the import fails

1. If your Spotify login is no longer valid, choose **Reconnect** under **Settings → Account → Spotify connection**.
2. Open the menu next to the import under **Import history** and choose **Retry**. It continues where it stopped.

The server log (`docker compose logs server`) shows the reason. Temporary errors are tried up to 10 times before an import fails.

**If the upload itself fails,** check that you selected the right files. Behind a reverse proxy, the upload can also be too large for the proxy, often with the error `413`. See [Allow large uploads](/your_spotify/reverse-proxy/#allow-large-uploads).

**If the status is "Failed and cleaned",** the uploaded files are gone, and you have to upload them again. This happens when you choose **Clean up**. It also happens after an update if your compose file is missing the `imports` volume from the [example compose file](/your_spotify/install/#3-start-the-containers). Add the volume first in that case.
