---
title: Build from source
description: Build the Docker images yourself, or run Your Spotify without Docker.
---

The [published Docker images](/your_spotify/install/) are the easiest way to run Your Spotify. This page is for building everything from the source code.

## Build the Docker images yourself

```bash
git clone https://github.com/TheTastyHanuta/your_spotify.git
cd your_spotify
docker build -f Dockerfile.server.production -t your_spotify_server .
docker build -f Dockerfile.client.production -t your_spotify_client .
```

Then use `your_spotify_server` and `your_spotify_client` as the `image` of the `server` and `web` services in your compose file.

## Run it without Docker

You need:

- a running MongoDB database
- Node.js 24, the version the Docker images use
- pnpm, in the version listed as `packageManager` in the root `package.json`
- a web server such as Nginx or Apache for the web app
- [an address and a Spotify app](/your_spotify/install/#1-choose-how-you-open-it), as for the Docker setup

Download the code and install its dependencies:

```bash
git clone https://github.com/TheTastyHanuta/your_spotify.git
cd your_spotify
pnpm install --frozen-lockfile
```

### Server

Build it:

```bash
cd apps/server
pnpm build
```

Create a file named `.env` in `apps/server`:

```dotenv title="apps/server/.env"
API_ENDPOINT=http://127.0.0.1:8080
CLIENT_ENDPOINT=http://127.0.0.1:3000
MONGO_ENDPOINT=mongodb://127.0.0.1:27017/your_spotify
SPOTIFY_PUBLIC=your_spotify_client_id
SPOTIFY_SECRET=your_spotify_client_secret
NODE_ENV=production
```

Set `MONGO_ENDPOINT` even for a local database, because its default only works with Docker. All other options are listed in [Environment variables](/your_spotify/environment-variables/).

Update the database, then start the server:

```bash
node --env-file=.env build/index.js --migrate
node --env-file=.env build/index.js
```

:::caution
Run the first command again after every update, before you start the new version, and back up your database first. Only the Docker image does this on its own.
:::

### Web app

From the root of the repository:

```bash
cd apps/client
pnpm build
cp build/variables-template.js build/variables.js
```

Then edit two files, and repeat this after every build:

1. In `build/variables.js`, replace `__API_ENDPOINT__` with the address of your API.
2. In `build/index.html`, find `connect-src` in the Content Security Policy and set its URL to the same address, with a `/` at the end. The preview image addresses in the same file are optional.

Serve the whole `apps/client/build` folder with your web server. Paths without a file, such as `/history`, have to return `index.html`:

- **Apache:** the folder includes an `.htaccess` file that does this.
- **Nginx:** copy the `map` and `server` blocks from [nginx.conf](https://github.com/TheTastyHanuta/your_spotify/blob/master/apps/client/scripts/run/nginx.conf), which the Docker image uses, and set `root` to your `build` folder.

## Start it with systemd

To start the server with your machine, create the file `~/.config/systemd/user/your_spotify.service` (and its folder, if it doesn't exist). Replace `/home/you/your_spotify` with the folder of the repository, and the path to Node.js with the output of `which node` (or `nvm which current`).

```ini title="your_spotify.service"
[Unit]
Description=Your Spotify server

[Service]
WorkingDirectory=/home/you/your_spotify/apps/server
EnvironmentFile=/home/you/your_spotify/apps/server/.env
ExecStart=/usr/bin/node build/index.js
Restart=on-failure
RestartSec=10

[Install]
WantedBy=default.target
```

Enable it, and let it run while you are logged out:

```bash
systemctl --user daemon-reload
systemctl --user enable --now your_spotify
loginctl enable-linger
```

`journalctl --user -u your_spotify` shows its log.
