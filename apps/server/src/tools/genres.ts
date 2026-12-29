import { ArtistModel } from "../database/Models";
import { DAY_MS } from "./date";
import { logger } from "./logger";
import { wait } from "./misc";
import { Version } from "./version";

// Spotify returns empty genres to development mode apps, so they are taken
// from MusicBrainz. They go to mbGenres: the genres Spotify gave before are
// kept as they are. The artists' countries, which Spotify never had, are looked
// up here too, so both share one request per second.
// MusicBrainz allows one request per second and asks for a user agent.
const API = "https://musicbrainz.org/ws/2";
const REQUEST_INTERVAL_MS = 1100;
const REQUEST_TIMEOUT_MS = 30_000;
// MusicBrainz refuses most requests with a 503 when it is busy, whoever asks
const MAX_TRIES = 10;
const RETRY_AFTER_MS = 2000;
const MAX_RETRY_AFTER_MS = 60_000;
const BATCH = 30;
// Artist links per request, the most MusicBrainz takes
const COUNTRY_BATCH = 100;
const IDLE_MS = 10 * 60 * 1000;
const RETRY_EMPTY_AFTER_MS = 30 * DAY_MS;
const MAX_GENRES = 6;

// The loop pauses for at least that long
class MusicBrainzError extends Error {
  constructor(
    status: number,
    readonly retryAfterMs: number,
  ) {
    super(`MusicBrainz answered ${status}`);
  }
}

// Seconds or a date
export function parseRetryAfter(header: string | null, now = Date.now()) {
  const seconds = Number(header);
  const ms = Number.isNaN(seconds)
    ? new Date(header!).getTime() - now
    : seconds * 1000;
  return ms > 0 ? ms : RETRY_AFTER_MS;
}

async function request<T>(path: string): Promise<T | null> {
  for (let tries = 1; ; tries += 1) {
    const response = await fetch(`${API}${path}`, {
      headers: {
        "User-Agent": `YourSpotify/${Version.thisOne().toString()} ( https://github.com/TheTastyHanuta/your_spotify )`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    await wait(REQUEST_INTERVAL_MS);
    if (response.ok) {
      return (await response.json()) as T;
    }
    // Unknown or malformed id: not found, so a bad artist cannot block the loop
    if (response.status === 404 || response.status === 400) {
      return null;
    }
    const busy = response.status === 429 || response.status >= 500;
    const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
    // Anything else says nothing about the artists, like a 403 for the server
    if (!busy || tries === MAX_TRIES || retryAfter > MAX_RETRY_AFTER_MS) {
      throw new MusicBrainzError(response.status, retryAfter);
    }
    await wait(retryAfter);
  }
}

const spotifyLink = (spotifyId: string) =>
  encodeURIComponent(`https://open.spotify.com/artist/${spotifyId}`);

// MusicBrainz finds artists by their Spotify link. Matching tracks by ISRC
// instead was tried: on a real library it found nearly no artist with genres
// that the link did not, since MusicBrainz has no genres for them anyway.
async function fetchGenres(spotifyId: string) {
  const url = await request<{ relations?: { artist?: { id: string } }[] }>(
    `/url?resource=${spotifyLink(spotifyId)}&inc=artist-rels&fmt=json`,
  );
  const mbid = url?.relations?.find((r) => r.artist)?.artist?.id;
  if (!mbid) {
    return [];
  }
  // Genres are the community tags found in MusicBrainz's genre list, the
  // other tags are not genres ("seen live", "fixme"...)
  const result = await request<{ genres?: { name: string; count: number }[] }>(
    `/artist/${mbid}?inc=genres&fmt=json`,
  );
  return (result?.genres ?? [])
    .filter((genre) => genre.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_GENRES)
    .map((genre) => genre.name.toLowerCase());
}

async function enrichBatch() {
  const artists = await ArtistModel.find(
    {
      $or: [
        { mbGenresFetchedAt: null },
        {
          mbGenres: { $size: 0 },
          mbGenresFetchedAt: {
            $lt: new Date(Date.now() - RETRY_EMPTY_AFTER_MS),
          },
        },
      ],
    },
    { id: 1 },
  )
    .limit(BATCH)
    .lean();

  for (const artist of artists) {
    const mbGenres = await fetchGenres(artist.id);
    await ArtistModel.updateOne(
      { id: artist.id },
      { mbGenres, mbGenresFetchedAt: new Date() },
    );
  }
  return artists.length;
}

type MusicBrainzUrl = {
  resource: string;
  relations?: { artist?: { country?: string | null } }[];
};

// Codes MusicBrainz uses that are no country on the map: Europe, worldwide,
// unknown, Antarctica and former countries
const NO_COUNTRY = ["XE", "XW", "XU", "AQ", "AN", "CS", "SU", "XC", "XG", "YU"];

// The country of each artist in the answer, by Spotify ID. Asked for a single
// link, MusicBrainz answers with that link instead of a list.
export function countriesFrom(
  answer: { urls: MusicBrainzUrl[] } | MusicBrainzUrl | null,
) {
  const urls = !answer ? [] : "urls" in answer ? answer.urls : [answer];
  const countries = new Map<string, string>();
  for (const { resource, relations } of urls) {
    const country = relations
      ?.map((relation) => relation.artist?.country)
      .find(
        (code) => code && /^[A-Z]{2}$/.test(code) && !NO_COUNTRY.includes(code),
      );
    if (country) {
      countries.set(resource.slice(resource.lastIndexOf("/") + 1), country);
    }
  }
  return countries;
}

export const fetchCountries = async (spotifyIds: string[]) =>
  countriesFrom(
    await request(
      `/url?${spotifyIds.map((id) => `resource=${spotifyLink(id)}`).join("&")}&inc=artist-rels&fmt=json`,
    ),
  );

async function lookUpCountries() {
  const artists = await ArtistModel.find(
    {
      $or: [
        { mbCountryFetchedAt: null },
        {
          mbCountry: null,
          mbCountryFetchedAt: {
            $lt: new Date(Date.now() - RETRY_EMPTY_AFTER_MS),
          },
        },
      ],
    },
    { id: 1 },
  )
    .limit(COUNTRY_BATCH)
    .lean();
  if (artists.length === 0) {
    return 0;
  }

  const countries = await fetchCountries(artists.map((artist) => artist.id));
  const mbCountryFetchedAt = new Date();
  await ArtistModel.bulkWrite(
    artists.map(({ id }) => {
      const mbCountry = countries.get(id);
      return {
        updateOne: {
          filter: { id },
          update: {
            $set: { mbCountryFetchedAt, ...(mbCountry && { mbCountry }) },
          },
        },
      };
    }),
  );
  return artists.length;
}

export async function genresLoop() {
  while (true) {
    let pause = IDLE_MS;
    try {
      // Countries first: one request covers 100 artists, genres take two each
      const located = await lookUpCountries();
      if (located > 0) {
        logger.info(`[countries] looked up ${located} artists on MusicBrainz`);
        continue;
      }
      const done = await enrichBatch();
      if (done > 0) {
        logger.info(`[genres] looked up ${done} artists on MusicBrainz`);
        continue;
      }
    } catch (error) {
      if (error instanceof MusicBrainzError) {
        pause = Math.max(pause, error.retryAfterMs);
      }
      logger.warn(
        `[musicbrainz] lookup paused: ${error instanceof Error ? error.message : error}`,
      );
    }
    await wait(pause);
  }
}

// Genres used by the stats: Spotify's, which are more precise, or
// MusicBrainz's for artists Spotify gave none
export const genresOf = (artist: { genres?: string[]; mbGenres?: string[] }) =>
  artist.genres?.length ? artist.genres : (artist.mbGenres ?? []);
