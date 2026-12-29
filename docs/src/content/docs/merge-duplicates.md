---
title: Merge duplicate songs
description: Join the versions of a song that Spotify lists separately, so they count as one.
---

Spotify gives a song a new ID on every release it appears on, such as a single, an album and a compilation. Your statistics could then count one song several times.

New listens are matched automatically by their ISRC, the code that identifies a recording. History recorded by the original project or an older version of this fork can still contain duplicates. An administrator can merge them for the whole server.

Open **Settings → Admin → Merge duplicate songs**:

1. **Start the lookup.** The server asks Spotify for the ISRC of every older song that has none yet. This takes a day or more for a large history, and your statistics don't change while it runs. It waits while an import runs, while Spotify blocks requests, or when the [daily request budget](/your_spotify/troubleshooting/#spotify-blocks-the-app) is used up, and then continues on its own.
2. **[Back up your database](/your_spotify/update/#back-up-your-database).** Only a backup can undo a merge.
3. **Check the preview.** It lists every song with several versions, and the version that stays: the one with the most listens. Uncheck songs you want to leave alone. Songs whose versions have different artists are already unchecked.
4. **Merge.** This applies to every user on the server. You can merge again later for songs found after that.

If the button says **Store ISRCs**, there is nothing to merge. It only saves the codes that were found.

Album statistics keep the album each listen was played from.
