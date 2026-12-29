---
title: Environment variables
description: All settings of the server and web containers.
---

Set these under `environment` in your compose file, then run `docker compose up -d` to apply them. They belong to the **server**, except for `API_ENDPOINT`, which both containers need, and `FRAME_ANCESTORS`, which belongs to **web**.

Personal settings such as the theme or timezone are in the app itself, under **Settings**.

## Required

| Variable | Description |
| :--- | :--- |
| `API_ENDPOINT` | The address of the API, without a slash at the end. Set the same value on **server** and **web** |
| `CLIENT_ENDPOINT` | The address of the web app, without a slash at the end |
| `SPOTIFY_PUBLIC` | The client ID of your [Spotify app](/your_spotify/install/#2-create-the-spotify-app) |
| `SPOTIFY_SECRET` | The client secret of your Spotify app |

## Common

| Variable | Description |
| :--- | :--- |
| `TIMEZONE` | The timezone for statistics of users who haven't set their own. Listens are stored in UTC, so you can change it at any time. Default: `Europe/Paris` |
| `MONGO_ENDPOINT` | The address of the database, where `mongo` is the name of its service in the compose file. Default: `mongodb://mongo:27017/your_spotify` |
| `COOKIE_VALIDITY_MS` | How long a login lasts on a device that isn't used. Despite its name, it takes [values like `30d` or `12h`](https://github.com/vercel/ms). Default: `30d` |
| `LOG_LEVEL` | `debug`, `info`, `warn` or `error`. Use `debug` to look into a problem. Default: `info` |

## Spotify requests

| Variable | Description |
| :--- | :--- |
| `SPOTIFY_API_DELAY_MS` | The shortest time between two requests to Spotify, in milliseconds. A longer delay makes it less likely that Spotify blocks the app. Imports and the duplicate song lookup wait at least 1.5 times as long, and usually much longer. Default: `2000` |
| `DISABLE_POLLING` | `true` stops recording new listens, for example if you only use imports. Imports and logins still work. Default: `false` |
| `MAX_IMPORT_CACHE_SIZE` | How many items an import keeps in memory per user. More means fewer requests to Spotify. Default: `100000` |

## Rarely needed

| Variable | Description |
| :--- | :--- |
| `CORS` | The web addresses that may use the API, separated by commas without spaces. Only needed if you serve the web app from several addresses. Default: `CLIENT_ENDPOINT` |
| `FRAME_ANCESTORS` | For **web**: the sites that may show Your Spotify in a frame, separated by commas. `i-want-a-security-vulnerability-and-want-to-allow-all-frame-ancestors` allows every site. |
| `PROMETHEUS_USERNAME` | The username for the [Prometheus metrics](https://github.com/TheTastyHanuta/your_spotify/blob/master/apps/server/README.md#prometheus) at `/metrics`. |
| `PROMETHEUS_PASSWORD` | The password for the Prometheus metrics. |
| `MONGO_NO_ADMIN_RIGHTS` | `true` if the database user has no admin rights. Default: `false` |
| `PORT` | The port the server listens on. Leave it alone with Docker, and change the `ports` line instead. Default: `8080` |
