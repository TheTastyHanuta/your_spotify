import { logger } from "../../tools/logger";
import { serialize, wait } from "../../tools/misc";
import { releaseDatesByPrimary } from "../../tools/releaseDates";
import { AlbumModel, TrackModel } from "../Models";

const HOUR_MS = 60 * 60 * 1000;

// Recomputes every song's earliest release from the stored tracks and albums
// and writes the differences. A full pass heals whatever a write missed.
// shortcut: full scan every hour, fine up to a few hundred thousand tracks;
// switch to an incremental refresh if catalogs get much bigger
async function refresh() {
  const [tracks, albums] = await Promise.all([
    TrackModel.find(
      {},
      { _id: 0, id: 1, album: 1, mergedInto: 1, releaseDate: 1 },
    ).lean<
      { id: string; album: string; mergedInto?: string; releaseDate?: string }[]
    >(),
    AlbumModel.find({}, { _id: 0, id: 1, release_date: 1 }).lean<
      { id: string; release_date?: string }[]
    >(),
  ]);
  const { set, unset } = releaseDatesByPrimary(
    tracks,
    new Map(albums.map((album) => [album.id, album.release_date ?? ""])),
  );
  if (set.size > 0) {
    await TrackModel.bulkWrite(
      [...set].map(([id, releaseDate]) => ({
        updateOne: { filter: { id }, update: { $set: { releaseDate } } },
      })),
      { ordered: false },
    );
  }
  if (unset.length > 0) {
    await TrackModel.updateMany(
      { id: { $in: unset } },
      { $unset: { releaseDate: 1 } },
    );
  }
  return { set: set.size, unset: unset.length };
}

// One pass at a time: an hourly pass reading before a merge would otherwise
// write its stale dates over the merge's own refresh
export const refreshReleaseDates = serialize(refresh);

export async function releaseDatesLoop() {
  while (true) {
    try {
      const { set, unset } = await refreshReleaseDates();
      if (set + unset > 0) {
        logger.info(`[release dates] set ${set}, unset ${unset}`);
      }
    } catch (error) {
      logger.warn(
        `[release dates] refresh failed: ${error instanceof Error ? error.message : error}`,
      );
    }
    await wait(HOUR_MS);
  }
}
