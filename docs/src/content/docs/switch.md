---
title: Switch from the original
description: Move from Yooooomi/your_spotify or the linuxserver.io image to this fork and keep your data.
prev: false
next:
  link: /your_spotify/merge-duplicates/
  label: Merge duplicate songs
---

You keep your database, your settings and your Spotify app. The two app images change, and the compose file gets a few new lines. [What this fork adds](/your_spotify/features/) lists what you get.

The commands below use the service names `server`, `web` and `mongo` and the database name `your_spotify`. Yours may differ:

- `docker compose config --services` lists your service names.
- The database name is the last part of `MONGO_ENDPOINT`, before any `?`. If that isn't set, it is `your_spotify`.

If your database needs a password or runs somewhere else, back it up with the tools you normally use for it.

Using the linuxserver.io image? Continue with [its own section](#from-the-linuxserverio-image).

## 1. Back up your database

:::caution[Do this before you switch]
The new server changes the database as soon as it starts. A backup made later can't bring you back to the original project.
:::

Stop the app, so nothing is written during the backup, then copy the database into a file:

```bash
docker compose stop server web
docker compose exec mongo mongodump --archive=/tmp/before-switch.archive --db your_spotify
docker compose cp mongo:/tmp/before-switch.archive ./before-switch.archive
docker compose exec mongo rm /tmp/before-switch.archive
ls -lh before-switch.archive
```

The last command shows the file's size. If a command showed an error or the file is empty, stop here and don't switch.

Also save a copy of your compose file. Keep both until you are happy with the switch, and give later backups another file name. Keep the backup private, because it contains the Spotify logins of all users.

## 2. Change the compose file

In your existing compose file, replace the `yooooomi/…` images of `server` and `web` with the ones below, and add the lines marked with `# new`. This is not a complete file, so keep all your other lines.

```yaml title="Changes to your compose file"
services:
  server:
    image: ghcr.io/thetastyhanuta/your_spotify_server:latest # changed
    init: true # new
    volumes: # new
      - imports:/tmp/imports # new

  web:
    image: ghcr.io/thetastyhanuta/your_spotify_client:latest # changed
    init: true # new

volumes: # new, at the very left, not inside services
  imports: # new
```

- `imports` keeps uploaded history files, so an import can continue after a restart or an update. Use a named volume as shown, not a folder: the server does not run as root and could not write to it.
- `init: true` lets the containers stop quickly.

:::caution[Leave the mongo image as it is]
MongoDB can't open data files from a much older major version.
:::

## 3. Start the new version

```bash
docker compose config --quiet
docker compose pull server web
docker compose up -d
docker compose logs -f server
```

The first command prints nothing if the file is valid, and otherwise says what is wrong. The last one follows the server log. Wait for `Migrations successfully ran`, then press Ctrl+C.

Open the web app and check that:

- your accounts and older listening history are still there
- a song you play now shows up on the **History** page within about 10 minutes

Your older history can still contain the same song several times, for example as a single and on an album. [Merge duplicate songs](/your_spotify/merge-duplicates/) joins them.

## Going back

To return to the original project, stop the app and restore the backup from step 1:

```bash
docker compose stop server web
docker compose exec mongo rm -f /tmp/restore.archive
docker compose cp ./before-switch.archive mongo:/tmp/restore.archive
docker compose exec mongo mongorestore --drop --archive=/tmp/restore.archive --nsInclude='your_spotify.*'
```

The last line should end with `0 document(s) failed to restore`, and the number of restored documents before it must not be 0. If there is an error, don't continue: the original app would start on a half-restored database. Otherwise, put back the copy of your old compose file and start it:

```bash
docker compose pull server web
docker compose up -d
```

Listens recorded since the backup are lost, except for up to the last 50 plays, which Spotify still returns.

## From the linuxserver.io image

The [linuxserver.io image](https://github.com/linuxserver/docker-your_spotify) runs the server and the web app in one container, with the API under `/api`. This fork uses two containers and a separate address for the API.

1. **Back up your database** as in [step 1](#1-back-up-your-database), but stop your linuxserver.io container instead of `server web`. Also save a copy of your compose file and your proxy configuration.
2. **Replace the container.** Remove the linuxserver.io service, and add the `server` and `web` services and the `volumes` block from the [example compose file](/your_spotify/install/#3-start-the-containers). Keep your existing Mongo service and its data, and don't add the one from the example.
3. **Copy your settings** to `server`: `SPOTIFY_PUBLIC`, `SPOTIFY_SECRET`, `MONGO_ENDPOINT` and anything else you changed. If you had set `TZ`, use [`TIMEZONE`](/your_spotify/environment-variables/#common) instead.
4. **Connect the database.** Under `depends_on`, enter the name of your Mongo service. If your database is not in the same compose file, remove `depends_on`, and make sure the server can reach it, for example through a shared Docker network.
5. **Set the addresses.** The API now needs its own address, so [choose how you open it](/your_spotify/install/#1-choose-how-you-open-it) again. `APP_URL` becomes `CLIENT_ENDPOINT` on `server`, and the new API address is `API_ENDPOINT` on both `server` and `web`. If you opened the old container directly over HTTPS, without a reverse proxy, you need [one](/your_spotify/reverse-proxy/) now.
6. **Change the redirect URI** in the Spotify dashboard to your `API_ENDPOINT` followed by `/oauth/spotify/callback`. It no longer contains `/api`.
7. **Start it** as in [step 3](#3-start-the-new-version).

To go back, stop `server` and `web` and restore the backup as in [Going back](#going-back). Then put back your old compose file, your proxy configuration and the redirect URI ending in `/api/oauth/spotify/callback`, and run `docker compose up -d --remove-orphans`.
