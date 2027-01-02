import { AsyncLocalStorage } from "async_hooks";

import { Types } from "mongoose";

import { getUserFromField, replaceTokens } from "../../database";
import { getBudgetUsage } from "../../database/queries/spotifyUsage";
import { SpotifyAlbum } from "../../database/schemas/album";
import { SpotifyArtist } from "../../database/schemas/artist";
import { SpotifyTrack } from "../../database/schemas/track";
import { User } from "../../database/schemas/user";
import { getWithDefault } from "../env";
import { SpotifyReauthRequiredError } from "../errors/Spotify";
import { stopIfPauseRequested } from "../importers/types";
import { logger } from "../logger";
import { chunk } from "../misc";
import { spotifyProvider } from "../oauth/Provider";
import {
  BACKGROUND_SOURCES,
  backgroundPaceMs,
  HOUR_MS,
  UsageSource,
} from "../spotifyUsage/summary";
import { HttpError, RateLimitedError, requestSource } from "./queueHttpClient";

// A song of an album's tracklist (Spotify's simplified track)
export interface SpotifyAlbumTrack {
  id: string | null;
  name: string;
  disc_number: number;
  track_number: number;
  duration_ms: number;
  artists: { id: string | null }[];
}

export interface SpotifyPage<T> {
  items: T[];
  next: string | null;
}

export interface SpotifyMe {
  id: string;
  // Never changes, unlike id
  account_id?: string;
  display_name: string;
}

interface SpotifyPlaylist {
  id: string;
  name: string;
  owner: { id: string };
}

// A background job (import, ISRC lookups) its requests run in: they go out at
// least slowdownMs apart, which leaves more of Spotify's limit, shared with the
// polling loop, to the polling loop. lastTurn is when the job's last request
// was let through (see waitForBackgroundTurn).
export interface BackgroundJob {
  slowdownMs: number;
  lastTurn: number;
}

export const backgroundJob = (slowdownMs: number): BackgroundJob => ({
  slowdownMs,
  lastTurn: 0,
});

export const requestSlowdown = new AsyncLocalStorage<BackgroundJob>();

// Background jobs wait this long after a ban ends. It is longer than the
// polling interval, so the polling loop catches up on the listens of the ban
// before a job uses Spotify's limit again.
export const RESUME_MARGIN_MS = 5 * 60 * 1000;

// The slowdown overlaps the delay the queue keeps between all requests: it
// is the shortest gap between the requests of a background job (imports, ISRC
// lookups); their pace over the day is usually longer. Jobs start a bit slower
// than that delay, which leaves room for the polling loop, and every ban slows
// them down by half again, until one request every 32s with the default delay.
// The pace stretches by the same factor.
export const slowdownMsOf = (state: { slowdownMs?: number }) =>
  state.slowdownMs ?? 1.5 * getWithDefault("SPOTIFY_API_DELAY_MS", 2000);

// How many times slower than at the start bans made a job, at least 1 (a
// slowdown saved before the delay was raised) and 1 without a delay
export const banFactorOf = (slowdownMs: number) => {
  const base = slowdownMsOf({});
  return base > 0 ? Math.max(1, slowdownMs / base) : 1;
};

export const nextSlowdownMs = (state: { slowdownMs?: number }) =>
  Math.min(
    slowdownMsOf(state) * 1.5,
    16 * getWithDefault("SPOTIFY_API_DELAY_MS", 2000),
  );

// The daily request budget is used up. Jobs wait for it like for a ban, but
// do not slow down: Spotify did not complain.
export class BudgetExceededError extends RateLimitedError {}

// Shared by all background jobs, exported for the tests to reset:
// lastAdmission is when the last background request was let through, waiters
// wake the jobs waiting for a turn, wakes counts the wakes, so one that comes
// while a job reads the usage still counts
export const turns = {
  lastAdmission: 0,
  waiters: new Set<() => void>(),
  wakes: 0,
};
// How often a waiting job reads the usage again, so requests of polling and
// the pages that leave the window shorten its wait
const RECHECK_MS = 60 * 1000;

// Waiting jobs look again at once: a paused import stops, a new budget counts
export function wakeBackgroundWaiters() {
  turns.wakes += 1;
  for (const wakeUp of turns.waiters) {
    wakeUp();
  }
}

const sleepUnlessWoken = (ms: number) =>
  new Promise<void>((resolve) => {
    const wakeUp = () => {
      clearTimeout(timer);
      turns.waiters.delete(wakeUp);
      resolve();
    };
    // Rounded up: timers take whole milliseconds, a job woken just before its
    // turn would read the usage again for nothing
    const timer = setTimeout(wakeUp, Math.ceil(ms));
    turns.waiters.add(wakeUp);
  });

// Background requests of all jobs go out one pace apart, so they spread their
// share of the daily budget over the day instead of spending it in a burst.
// A job slowed down by bans also waits as many paces after its own last turn,
// and at least its slowdown; counted from the last turn of any job, a job at
// normal speed taking every turn would hold it back for good. The wait is cut
// short by wakeBackgroundWaiters, so a paused import stops at once.
// shortcut: the ISRC lookups' pause and "an import started" are only checked
// before a lookup, so one that waited may send its request after them, and the
// ones that check a missing ISRC; pass a
// stop check in BackgroundJob if long waits make that matter.
export async function waitForBackgroundTurn(
  job: BackgroundJob,
  getUsage = getBudgetUsage,
) {
  const banFactor = banFactorOf(job.slowdownMs);
  for (;;) {
    stopIfPauseRequested();
    const seenWakes = turns.wakes;
    const usage = await getUsage();
    if (turns.wakes !== seenWakes) {
      continue;
    }
    if (usage.used >= usage.budget) {
      throw new BudgetExceededError(
        usage.until ?? new Date(Date.now() + HOUR_MS),
      );
    }
    const pace = backgroundPaceMs(usage);
    const due =
      pace === null
        ? Infinity
        : Math.max(
            turns.lastAdmission + pace,
            job.lastTurn + Math.max(pace * banFactor, job.slowdownMs),
          );
    const now = Date.now();
    // No await between the check and the update, so two jobs never both go
    if (now >= due) {
      turns.lastAdmission = now;
      job.lastTurn = now;
      return;
    }
    await sleepUnlessWoken(Math.min(due - now, RECHECK_MS));
  }
}

export class SpotifyAPI {
  constructor(private readonly userId: string) {}

  // The account cannot authenticate on its own anymore. Discard what is left
  // and flag it, so the client knows to ask for a Spotify reconnection. Returns
  // the access token instead when the refused tokens were replaced meanwhile.
  private async requireReauth(user: User) {
    const { _id: userId, username } = user;
    const flagged = await replaceTokens(userId, user.refreshToken, {
      accessToken: null,
      refreshToken: null,
      spotifyReauthRequired: true,
    });
    if (!flagged) {
      const current = await getUserFromField("_id", userId, true);
      if (current?.accessToken) {
        return current.accessToken;
      }
    }
    // Flagged accounts still get here from API routes
    if (!user.spotifyReauthRequired) {
      logger.warn(
        `[${username}]: Spotify login is no longer valid, listens are not recorded until this user logs in again`,
      );
    }
    throw new SpotifyReauthRequiredError(username);
  }

  private async checkToken() {
    // Every request of an import comes here, also the album and artist
    // lookups while storing its listens
    stopIfPauseRequested();
    if (BACKGROUND_SOURCES.includes(requestSource.getStore() as UsageSource)) {
      await waitForBackgroundTurn(
        requestSlowdown.getStore() ?? backgroundJob(slowdownMsOf({})),
      );
    }
    const user = await getUserFromField(
      "_id",
      new Types.ObjectId(this.userId),
      true,
    );
    let access: string | null | undefined = user?.accessToken;
    if (!user) {
      throw new Error("User not found");
    }
    if (!user.spotifyId) {
      throw new Error("User has no spotify id");
    }
    // Refresh the token if it expires in less than two minutes (1000ms * 120).
    // A missing access token also goes through the refresh, so a still valid
    // refresh token is used instead of being discarded further down.
    if (!access || Date.now() > user.expiresIn - 1000 * 120) {
      const token = user.refreshToken;
      if (!token) {
        // Nothing left to refresh with, which is how accounts that were
        // discarded before the flag existed present themselves.
        return spotifyProvider.getHttpClient(await this.requireReauth(user));
      }
      let infos;
      try {
        infos = await spotifyProvider.refresh(token);
      } catch (e) {
        if (
          e instanceof HttpError &&
          e.status === 400 &&
          e.body.includes("invalid_grant")
        ) {
          // Spotify expires refresh tokens six months after the authorization
          // and asks us to discard them instead of retrying.
          return spotifyProvider.getHttpClient(await this.requireReauth(user));
        }
        throw e;
      }

      await replaceTokens(user._id, token, infos);
      logger.debug(`Refreshed token for ${user.username}`);
      access = infos.accessToken;
    }
    if (!access) {
      access = await this.requireReauth(user);
    }
    return spotifyProvider.getHttpClient(access);
  }

  public async raw(url: string) {
    const client = await this.checkToken();
    return client.get(url);
  }

  public async playTrack(trackUri: string) {
    const client = await this.checkToken();
    return client.put("/me/player/play", { data: { uris: [trackUri] } });
  }

  public async me() {
    const client = await this.checkToken();
    const res = await client.get("/me", { priority: "high" });
    return res.data as SpotifyMe;
  }

  public async playlists() {
    const items: SpotifyPlaylist[] = [];

    let nextUrl = "/me/playlists?limit=50";
    while (nextUrl) {
      const thisUrl = nextUrl;

      const client = await this.checkToken();
      const res = await client.get(thisUrl);
      nextUrl = res.data.next;
      items.push(...res.data.items);
    }
    return items;
  }

  private async handleAddIdsToPlaylist(id: string, ids: string[]) {
    const chunks = chunk(ids, 100);
    for (let i = 0; i < chunks.length; i += 1) {
      const chk = chunks[i]!;

      const client = await this.checkToken();
      await client.post(`/playlists/${id}/items`, {
        data: { uris: chk.map((trackId) => `spotify:track:${trackId}`) },
      });
    }
  }

  public async addToPlaylist(id: string, ids: string[]) {
    await this.checkToken();
    return this.handleAddIdsToPlaylist(id, ids);
  }

  public async createPlaylist(name: string, ids: string[]) {
    const client = await this.checkToken();
    const { data } = await client.post(`/me/playlists`, {
      data: { name, public: true, collaborative: false, description: "" },
    });
    return this.handleAddIdsToPlaylist(data.id, ids);
  }

  // Only a missing or malformed id means the item does not exist. Anything
  // else (network errors, 5xx, 429s the client gave up on, token problems) is
  // thrown, so callers retry or fail visibly instead of dropping the listens
  // as if the item had never existed. A caller that stores "missing" for good
  // passes [404] only, so a 400 is thrown too.
  private async getItem<T>(url: string, missing = [400, 404]) {
    const client = await this.checkToken();
    try {
      const res = await client.get(url);
      return res.data as T;
    } catch (e) {
      if (e instanceof HttpError && missing.includes(e.status)) {
        return undefined;
      }
      throw e;
    }
  }

  async getTrack(id: string) {
    return this.getItem<SpotifyTrack>(`/tracks/${id}`);
  }

  async getTracks(spotifyIds: string[]) {
    const tracks: (SpotifyTrack | undefined)[] = [];
    for (const id of spotifyIds) {
      const track = await this.getTrack(id);
      tracks.push(track);
    }
    return tracks;
  }

  async getAlbum(id: string) {
    return this.getItem<SpotifyAlbum>(`/albums/${id}`);
  }

  // The album with the first page of its songs (up to 50); undefined only
  // when Spotify doesn't have it (404)
  async getAlbumWithTracks(id: string) {
    return this.getItem<{ tracks: SpotifyPage<SpotifyAlbumTrack> }>(
      `/albums/${id}`,
      [404],
    );
  }

  // One page of an album's songs, for albums with more than the 50 songs
  // GET /albums/{id} includes
  async getAlbumTracks(id: string, offset: number) {
    return this.getItem<SpotifyPage<SpotifyAlbumTrack>>(
      `/albums/${id}/tracks?limit=50&offset=${offset}`,
    );
  }

  async getAlbums(spotifyIds: string[]) {
    const albums: (SpotifyAlbum | undefined)[] = [];
    for (const id of spotifyIds) {
      const album = await this.getAlbum(id);
      albums.push(album);
    }
    return albums;
  }

  async getArtist(id: string) {
    return this.getItem<SpotifyArtist>(`/artists/${id}`);
  }

  async getArtists(spotifyIds: string[]) {
    const artists: (SpotifyArtist | undefined)[] = [];
    for (const id of spotifyIds) {
      const artist = await this.getArtist(id);
      artists.push(artist);
    }
    return artists;
  }

  public async search(track: string, artist: string) {
    try {
      const client = await this.checkToken();
      const limitedTrack = track.slice(0, 100);
      const limitedArtist = artist.slice(0, 100);
      const res = await client.get(
        `/search?q=track:${encodeURIComponent(
          limitedTrack,
        )}+artist:${encodeURIComponent(limitedArtist)}&type=track&limit=10`,
      );
      return res.data.tracks.items[0] as SpotifyTrack;
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status === 404) {
          return undefined;
        }
      }
      throw e;
    }
  }
}
