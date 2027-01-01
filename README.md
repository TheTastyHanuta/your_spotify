![Nightly build](https://github.com/TheTastyHanuta/your_spotify/actions/workflows/nightly.yml/badge.svg)
![Release](https://github.com/TheTastyHanuta/your_spotify/actions/workflows/release.yml/badge.svg)
![Checks](https://github.com/TheTastyHanuta/your_spotify/actions/workflows/checks.yml/badge.svg)

<p align='center'>
  <img width="100%" src="docs/screenshots/overview-dark.png" alt="Overview in dark mode for this year, showing listening totals compared with last year, listening over time, top songs and top artists">
</p>

# Your Spotify

**Your Spotify** is a self-hosted dashboard for your Spotify listening. A small server records what you play and stores it in your own database, and a web app turns it into statistics, over any period from today to your whole history.

**[Install](https://thetastyhanuta.github.io/your_spotify/install/)** · **[Switch from the original](https://thetastyhanuta.github.io/your_spotify/switch/)** · **[Documentation](https://thetastyhanuta.github.io/your_spotify/)** · **[Releases](https://github.com/TheTastyHanuta/your_spotify/releases)**

> **This is a fork** of [Yooooomi/your_spotify](https://github.com/Yooooomi/your_spotify), maintained since April 2026. I try to stay in sync with upstream regularly. It is a personal project, not affiliated with or supported by the original one, and comes with **no warranty**: back up your database before updating.

## What this fork adds

- A complete redesign, with dark and light themes and a layout for phones
- New pages for your habits, taste, discoveries, the countries of your artists, your listening story and a yearly recap
- Release date statistics, and playlists made from your insights
- Different versions of a song count as one, and every credited artist is shown
- Fewer blocks by Spotify, and imports that continue on their own after one
- Smaller Docker images that run without root rights

See the [full list](https://thetastyhanuta.github.io/your_spotify/features/).

## Screenshots

The screenshots show a made-up listening history built from real songs and artists.

| Habits                                                                                                                                                                                    | World map                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![Habits in light mode with streaks, a listening calendar, a weekday and hour heatmap and artists by time of day](docs/screenshots/habits-light.png)](docs/screenshots/habits-light.png) | [![World map in dark mode with the countries of the artists, colored by their share of the plays](docs/screenshots/map-dark.png)](docs/screenshots/map-dark.png) |
| **Taste**                                                                                                                                                                                 | **Your story**                                                                                                                                                   |
| [![Taste in dark mode with musical age, genres and the most played release years](docs/screenshots/taste-dark.png)](docs/screenshots/taste-dark.png)                                      | [![Your story in light mode with a timeline of artist and genre eras](docs/screenshots/story-light.png)](docs/screenshots/story-light.png)                       |

## Installation

You need [Docker](https://docs.docker.com/get-started/get-docker/) and a Spotify account with Premium. The [installation guide](https://thetastyhanuta.github.io/your_spotify/install/) takes you from the Spotify app to your first recorded song.

## Switching from the original YourSpotify

You keep your database, settings and Spotify app. Back up first and follow the [switching guide](https://thetastyhanuta.github.io/your_spotify/switch/).

## Contributing

Found a bug or have an idea? Open an [issue](https://github.com/TheTastyHanuta/your_spotify/issues/new/choose). If the problem also happens with the original project, please report it [there](https://github.com/Yooooomi/your_spotify/issues) as well. To work on the code, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Supporting this fork

If this fork is useful to you, you can support my work on it through GitHub Sponsors:

[![Sponsor](https://img.shields.io/badge/Sponsor-GitHub-ea4aaa.svg?logo=githubsponsors)](https://github.com/sponsors/TheTastyHanuta)

**Your Spotify** is created by [Yooooomi](https://github.com/Yooooomi), who works on it in their spare time. You can also support the original project:

[![Donate](https://img.shields.io/badge/Donate-PayPal-green.svg)](https://www.paypal.com/donate/?hosted_button_id=BLAPT49PK9A8G)

## License

**Your Spotify** is licensed under the [GNU General Public License v3.0](LICENSE). This fork is a modified version of [Yooooomi/your_spotify](https://github.com/Yooooomi/your_spotify), changed since April 2026 and distributed under the same license. The commit history lists every change.
