# Advanced setup

## Environment variables

All variables are set on the **server**, except `FRAME_ANCESTORS`, which belongs to the **web** container and `API_ENDPOINT`, which both need.

| Key                   | Default value (if any)             | Description                                                                                                                                                                                                               |
| :-------------------- | :--------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CLIENT_ENDPOINT       | REQUIRED                           | The address of your web application                                                                                                                                                                                       |
| API_ENDPOINT          | REQUIRED                           | The address of your server                                                                                                                                                                                                |
| SPOTIFY_PUBLIC        | REQUIRED                           | The client ID of your Spotify application (see [Create the Spotify application](../README.md#2-create-the-spotify-application))                                                                                           |
| SPOTIFY_SECRET        | REQUIRED                           | The client secret of your Spotify application (see [Create the Spotify application](../README.md#2-create-the-spotify-application))                                                                                       |
| TIMEZONE              | Europe/Paris                       | The default timezone of your stats. Each user can change it in the settings. Only affects how stats are computed, since data is saved in UTC                                                                              |
| MONGO_ENDPOINT        | mongodb://mongo:27017/your_spotify | The address of the Mongo database, where **mongo** is the name of your service in the compose file                                                                                                                        |
| PROMETHEUS_USERNAME   | _not defined_                      | Prometheus basic auth username (see [here](../apps/server/README.md#prometheus))                                                                                                                                          |
| PROMETHEUS_PASSWORD   | _not defined_                      | Prometheus basic auth password                                                                                                                                                                                            |
| LOG_LEVEL             | info                               | `debug`, `info`, `warn` or `error`; debug is useful if you encounter any bugs                                                                                                                                             |
| CORS                  | _not defined_                      | List of comma-separated origins allowed (not required; defaults to CLIENT_ENDPOINT)                                                                                                                                       |
| COOKIE_VALIDITY_MS    | 30d                                | How long a login stays valid, following [this pattern](https://github.com/vercel/ms). It is renewed while you keep using the app, so it only runs out when a device is not used for that long                             |
| MAX_IMPORT_CACHE_SIZE | 100000                             | The maximum number of cached items per user during an import. A larger cache reduces Spotify requests and can make imports faster                                                                                         |
| MONGO_NO_ADMIN_RIGHTS | false                              | Do not ask for admin rights on the Mongo database                                                                                                                                                                         |
| PORT                  | 8080                               | The port of the server, **do not** modify if you're using Docker                                                                                                                                                          |
| FRAME_ANCESTORS       | _not defined_                      | Sites allowed to frame the website, comma separated list of URLs (`i-want-a-security-vulnerability-and-want-to-allow-all-frame-ancestors` to allow every website)                                                         |
| SPOTIFY_API_DELAY_MS  | 2000                               | Minimum delay in milliseconds between Spotify requests (imports, polling, login). A longer delay makes Spotify rate limits less likely. Imports and the ISRC lookup wait at least 1.5 times as long, and usually much longer, as they spread the daily request budget over the day |
| DISABLE_POLLING       | false                              | Stop fetching recently played tracks from Spotify every few minutes, for example when you only use imports or while Spotify rate limits the app. Imports and the Spotify login still work                                 |

## Advanced CORS settings

**Manually specifying CORS configuration is not required for typical deployments.**
99.9% of users do not need to worry about this, it is handled automatically.

If your use case requires the backend to be used from multiple frontend origins, you can manually adjust the `CORS` variable.
For example, a value of `origin1,origin2` will allow `origin1` and `origin2`.

## Building the images yourself

If you prefer not to use the published images, you can build them from this repository:

```bash
git clone https://github.com/TheTastyHanuta/your_spotify.git
cd your_spotify
docker build -f Dockerfile.server.production -t your_spotify_server .
docker build -f Dockerfile.client.production -t your_spotify_client .
```

Then use `your_spotify_server` and `your_spotify_client` as the `image` of the `server` and `web` services in your compose file.

## Installing locally (not recommended)

You can follow the instructions [here](local-install.md). Note that you still need the [Spotify application](../README.md#2-create-the-spotify-application).
