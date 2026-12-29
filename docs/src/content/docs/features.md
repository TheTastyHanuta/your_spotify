---
title: What this fork adds
description: The differences between this fork and the original Your Spotify.
---

This fork of [Yooooomi/your_spotify](https://github.com/Yooooomi/your_spotify) has been maintained since April 2026. It regularly includes changes from the original project and adds the following.

## Statistics

- **New design:** the same layout on every page, colors taken from album and artist artwork, dark and light themes, comparisons with the previous period, and a layout for tablets and phones.
- **Taste:** genres, release years and decades, and your musical age over time.
- **Habits:** streaks, a listening calendar, time of day, longest listening sessions and how you get hooked on songs.
- **Discoveries:** new artists and songs, comebacks, hooked songs and artists you dove into.
- **World map:** the countries your artists come from, colored by their share of your plays, with each country's top artists.
- **Your story:** forgotten favorites, eras, evergreen songs and your hooks over the years.
- **On this day:** what you played on today's date in earlier years.
- **Recap:** a yearly summary compared with the year before, with an image to share.
- **Release dates:** the new releases you played most, how soon after release you got to them, and old songs that were new to you. A song counts from its earliest version, so a single that later appears on an album keeps the single's date.
- **Playlists from insights:** save lists like hooked songs, forgotten favorites and evergreen songs as a Spotify playlist.
- **Atmosphere:** snow in the page headers, and a sky on **Habits** for the time of day you listen most. You can change or turn this off under **Settings → Account → Appearance**.

The insight pages replace the original's **All stats** page.

## More accurate data

- **Duplicate songs count as one:** versions of a song with the same recording code (ISRC), for example on a single and an album, share one listening history. [Older history can be merged](/your_spotify/merge-duplicates/) too.
- **Every credited artist:** featured artists are shown, have their own page and appear in search.
- **The album you played from:** track and history views show which version of an album you listened to.
- **Remove wrong listens:** take a listen out of your statistics, and restore it later if you change your mind.
- **Genres from MusicBrainz:** Spotify no longer returns genres to new apps, so the server looks them up on [MusicBrainz](https://musicbrainz.org) in the background. Genres that Spotify returned earlier are kept. The artists' countries on the **World map** come from MusicBrainz too; it knows no country for some smaller artists.

## Reliability

- **Spotify's limits:** imports and the duplicate song lookup spread their requests over the day, which makes it less likely that Spotify blocks your app. If it does, imports wait and continue on their own, and your statistics stay available.
- **Spotify API usage:** administrators see how many requests the server sends, what sends them and when Spotify limited them.
- **Expired logins:** when Spotify ends the app's access, the app asks you to log in again instead of silently no longer recording.
- **Imports:** they save their progress, continue where they stopped after a failure and keep their uploaded files across updates.
- **Docker images:** both containers run without root rights, and the server image ships Node.js without npm or build tools.
