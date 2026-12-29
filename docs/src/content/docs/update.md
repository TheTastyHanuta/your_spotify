---
title: Update and back up
description: Back up your database, update to a new version and restore a backup.
---

The commands on this page run in the folder with your compose file. They assume the service names from the [example compose file](/your_spotify/install/#3-start-the-containers) and the database name `your_spotify`.

## Update

1. Read the upgrade notes on the [releases page](https://github.com/TheTastyHanuta/your_spotify/releases).
2. [Back up your database](#back-up-your-database).
3. Get the new version and start it:

   ```bash
   docker compose pull server web
   docker compose up -d
   ```

The server applies database changes by itself when it starts. Imports that were running continue after a few minutes.

:::caution[Keep your MongoDB version]
MongoDB can't open data files from a much older major version, so don't change the `mongo` image to a newer one. With a fixed major version such as `mongo:8`, you can run `docker compose pull mongo` to get its security updates.
:::

### Image versions

| Tag                         | What you get                                                           |
| :-------------------------- | :--------------------------------------------------------------------- |
| `latest`                    | The newest release                                                     |
| `nightly`                   | The current state of the `master` branch, for trying out changes early |
| Like `1.20.1-fork.11`       | This release, until you change the tag in your compose file            |

## Back up your database

```bash
docker compose stop server web
docker compose exec mongo mongodump --archive=/tmp/backup.archive --db your_spotify
docker compose cp mongo:/tmp/backup.archive "./your_spotify-$(date +%F-%H%M).archive"
docker compose exec mongo rm /tmp/backup.archive
docker compose start server web
ls -lh your_spotify-*.archive
```

This writes a file with the date and time in its name, and shows its size. If a command showed an error or the file is empty, the backup did not work. On Windows, run the commands in a WSL terminal.

- **Keep it private.** The file contains the Spotify logins of all users.
- **Store it on another device,** together with a copy of your compose file.
- **Unfinished imports are not included,** because their uploaded files are not in the database. Keep your Spotify export until its import is done.

## Restore a backup

Restoring replaces accounts, settings and listens with those from the backup. Everything recorded since then is lost, except for up to your last 50 plays, which Spotify still returns.

Replace the file name in the third command with your backup:

```bash
docker compose stop server web
docker compose exec mongo rm -f /tmp/restore.archive
docker compose cp ./your_spotify-2026-01-31-1200.archive mongo:/tmp/restore.archive
docker compose exec mongo mongorestore --drop --archive=/tmp/restore.archive --nsInclude='your_spotify.*'
```

The last line should end with `0 document(s) failed to restore`, and the number of restored documents before it must not be 0. If there is an error, don't start the app yet: the database may be only half restored. Otherwise:

```bash
docker compose exec mongo rm /tmp/restore.archive
docker compose up -d
```

To go back to an older version of Your Spotify, use a backup made with that version, and set both images to it before the last command.
