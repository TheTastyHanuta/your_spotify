import { Types } from "mongoose";

import type { SpotifyMe } from "../../tools/apis/spotifyApi";
import { primaryIdOf } from "../../tools/canonicalTracks";
import { chainEnds, unusedTracksToDelete } from "../../tools/orphanTracks";
import {
  AlbumModel,
  ArtistModel,
  InfosModel,
  TrackModel,
  UserModel,
} from "../Models";
import { Infos, notRemoved } from "../schemas/info";
import { Track } from "../schemas/track";
import { User } from "../schemas/user";

export const getUserFromField = async <F extends keyof User>(
  field: F,
  value: User[F],
  includeTokens: boolean,
) =>
  UserModel.findOne(
    { [field]: value },
    includeTokens ? "" : "-accessToken -refreshToken",
  );

// Spotify can change an account's id, but not its account_id. An id stored with
// another account_id now belongs to someone else, so it doesn't match.
export const userOfSpotifyAccount = <
  U extends Pick<User, "spotifyId" | "spotifyAccountId">,
>(
  users: U[],
  { id, account_id }: Pick<SpotifyMe, "id" | "account_id">,
) =>
  users.find((user) => account_id && user.spotifyAccountId === account_id) ??
  users.find(
    (user) => user.spotifyId === id && !(account_id && user.spotifyAccountId),
  );

export const getUserOfSpotifyAccount = async (me: SpotifyMe) =>
  userOfSpotifyAccount(
    await UserModel.find(
      {
        $or: [
          { spotifyId: me.id },
          ...(me.account_id ? [{ spotifyAccountId: me.account_id }] : []),
        ],
      },
      "-accessToken -refreshToken",
    ),
    me,
  );

export const getAllUsers = (includeTokens: boolean) =>
  UserModel.find({}, includeTokens ? "" : "-accessToken -refreshToken");

export const createUser = (
  username: string,
  spotifyId: string,
  admin: boolean,
) =>
  UserModel.create({
    username,
    admin,
    spotifyId,
    accessToken: "",
    refreshToken: "",
    expiresIn: 0,
    settings: {
      historyLine: false,
      preferredStatsPeriod: "month",
      nbElements: 10,
      metricUsed: "number",
      dateFormat: "default",
      weekStartsOn: 1,
    },
  });

export const storeInUser = <F extends keyof User>(
  field: F,
  value: User[F],
  infos: Partial<User>,
) =>
  UserModel.findOneAndUpdate({ [field]: value }, infos, {
    returnDocument: "after",
  });

// Only while refreshToken is still the stored one, null when it isn't: another
// request refreshed it first, or the user logged in meanwhile
export const replaceTokens = (
  userId: User["_id"],
  refreshToken: User["refreshToken"],
  infos: Partial<User>,
) => UserModel.findOneAndUpdate({ _id: userId, refreshToken }, infos);

export const storeFirstListenedAtIfLess = async (
  userId: string,
  playedAt: Date,
) => {
  const id = new Types.ObjectId(userId);
  const user = await getUserFromField("_id", id, false);
  if (
    user &&
    (!user.firstListenedAt ||
      playedAt.getTime() < user.firstListenedAt.getTime())
  ) {
    await storeInUser("_id", id, { firstListenedAt: playedAt });
  }
};

export const changeSetting = <F extends keyof User>(
  field: F,
  value: User[F],
  infos: Partial<User["settings"]>,
) => {
  const toSet: Record<string, any> = {};
  const toUnset: Record<string, any> = {};
  Object.keys(infos).forEach((key) => {
    const finalValue = infos[key as keyof typeof infos];
    if (finalValue === undefined) {
      toUnset[`settings.${key}`] = 1;
    } else {
      toSet[`settings.${key}`] = finalValue;
    }
  });
  return UserModel.findOneAndUpdate(
    { [field]: value },
    { $set: toSet, $unset: toUnset },
    { returnDocument: "after" },
  );
};

export const addTrackIdsToUser = async (
  id: string,
  infos: Omit<Infos, "owner">[],
) => {
  // A track merged after the caller resolved it would keep these listens
  // apart, so they go to the track it was merged into.
  // A merge target can itself be merged later, a few steps cover the chain.
  // Targets are loaded too, as a chain only continues to a stored track: six
  // loads follow five merges.
  const storedById = new Map<string, Pick<Track, "id" | "mergedInto">>();
  let ids = [...new Set(infos.map((info) => info.id))];
  for (let step = 0; step < 6 && ids.length > 0; step += 1) {
    const tracks = await TrackModel.find(
      { id: { $in: ids } },
      { id: 1, mergedInto: 1 },
    ).lean();
    for (const track of tracks) {
      storedById.set(track.id, track);
    }
    ids = tracks.flatMap((track) =>
      track.mergedInto && !storedById.has(track.mergedInto)
        ? [track.mergedInto]
        : [],
    );
  }
  const realInfos = infos.map((info) => ({
    ...info,
    id: primaryIdOf(storedById.get(info.id) ?? { id: info.id }, storedById),
    owner: new Types.ObjectId(id),
  }));
  return InfosModel.create(realInfos);
};

export const getCloseTrackId = async (
  userId: string,
  trackIds: string[],
  date: Date,
  secondsPlusMinus: number,
) => {
  const startDate = new Date(date.getTime());
  const endDate = new Date(date.getTime());
  startDate.setSeconds(startDate.getSeconds() - secondsPlusMinus);
  endDate.setSeconds(endDate.getSeconds() + secondsPlusMinus);
  return InfosModel.find({
    owner: userId,
    id: { $in: trackIds },
    played_at: { $gt: startDate, $lt: endDate },
  });
};

export const getUserInfoCount = async (userId: string) => {
  return InfosModel.countDocuments({ owner: new Types.ObjectId(userId) });
};

export const getPossibleDuplicates = async (
  userId: string,
  secondsPlusMinus: number,
  count: number,
  offset: number,
) => {
  return InfosModel.aggregate([
    // The later copy is deleted, which must not be the only one that counts
    { $match: { owner: new Types.ObjectId(userId), ...notRemoved } },
    { $sort: { played_at: 1 } },
    { $skip: offset },
    { $limit: count },
    { $group: { _id: "$id", infos: { $push: "$$ROOT" } } },
    {
      $addFields: {
        a: {
          $reduce: {
            input: "$infos",
            initialValue: { duplicates: [] },
            in: {
              last: "$$this",
              duplicates: {
                $concatArrays: [
                  "$$value.duplicates",
                  {
                    $cond: {
                      if: {
                        $and: [
                          { $gt: ["$$value.last.played_at", null] },
                          {
                            $lt: [
                              {
                                $subtract: [
                                  "$$this.played_at",
                                  "$$value.last.played_at",
                                ],
                              },
                              secondsPlusMinus * 1000,
                            ],
                          },
                        ],
                      },
                      then: [
                        [
                          "$$value.last",
                          "$$this",
                          {
                            $subtract: [
                              "$$this.played_at",
                              "$$value.last.played_at",
                            ],
                          },
                        ],
                      ],
                      else: [],
                    },
                  },
                ],
              },
            },
          },
        },
      },
    },
    {
      $project: {
        duplicates: "$a.duplicates",
        hasDuplicates: {
          $cond: [{ $gt: [{ $size: "$a.duplicates" }, 0] }, true, false],
        },
      },
    },
    { $match: { hasDuplicates: true } },
  ]);
};

export const getSongs = async (
  userId: string,
  offset: number,
  number: number,
  inter?: { start: Date; end: Date },
  // Only one artist's, album's or song's listens. Like their detail pages,
  // these keep blacklisted listens, not removed ones. month: only that month,
  // split in the stats timezone like the item's timeline.
  item?: {
    field: "id" | "albumId" | "artistIds";
    id: string;
    month?: { year: number; month: number; timezone: string };
  },
  // Only the listens the user removed
  removed = false,
) =>
  InfosModel.aggregate([
    {
      $match: {
        owner: new Types.ObjectId(userId),
        ...(inter
          ? { played_at: { $gt: inter.start, $lt: inter.end } }
          : undefined),
        ...(removed
          ? { blacklistedBy: "listen" }
          : item
            ? { [item.field]: item.id, ...notRemoved }
            : { blacklistedBy: { $exists: 0 } }),
        ...(item?.month && {
          $expr: {
            $and: [
              {
                $eq: [
                  {
                    $year: {
                      date: "$played_at",
                      timezone: item.month.timezone,
                    },
                  },
                  item.month.year,
                ],
              },
              {
                $eq: [
                  {
                    $month: {
                      date: "$played_at",
                      timezone: item.month.timezone,
                    },
                  },
                  item.month.month,
                ],
              },
            ],
          },
        }),
      },
    },
    { $sort: { played_at: -1 } },
    {
      $lookup: {
        from: "tracks",
        localField: "id",
        foreignField: "id",
        as: "track",
      },
    },
    { $unwind: "$track" },
    { $skip: offset },
    { $limit: number },
    {
      $lookup: {
        from: "albums",
        localField: "albumId",
        foreignField: "id",
        as: "track.full_album",
      },
    },
    {
      $unwind: { path: "$track.full_album", preserveNullAndEmptyArrays: true },
    },
    {
      $lookup: {
        from: "artists",
        localField: "track.artists",
        foreignField: "id",
        as: "track.full_artists",
      },
    },
  ]);

export const getUserCount = () => UserModel.countDocuments();
export const getUser = (nb: number) =>
  UserModel.find().sort({ _id: "asc" }).skip(nb).limit(1);

export const deleteAllInfosFromUserId = (userId: string) =>
  InfosModel.deleteMany({ owner: userId });
export const deleteUser = (userId: string) =>
  UserModel.findByIdAndDelete(userId);

export const deleteAllOrphanTracks = async () => {
  const tracks = await TrackModel.aggregate([
    {
      $lookup: {
        as: "infos",
        from: "infos",
        localField: "id",
        foreignField: "id",
      },
    },
    { $match: { $expr: { $eq: [{ $size: "$infos" }, 0] } } },
    { $project: { _id: 1, id: 1, mergedInto: 1 } },
  ]);
  const ends = chainEnds(tracks);
  const existing = new Set(
    ends.length > 0
      ? await TrackModel.distinct("id", { id: { $in: ends } })
      : [],
  );

  const tracksToDelete = unusedTracksToDelete(tracks, existing).map(
    (tr) => tr._id,
  );
  await TrackModel.deleteMany({ _id: { $in: tracksToDelete } });

  const albums = await AlbumModel.aggregate([
    {
      $lookup: {
        as: "tracks",
        from: "tracks",
        localField: "id",
        foreignField: "album",
      },
    },
    { $match: { $expr: { $eq: [{ $size: "$tracks" }, 0] } } },
  ]);

  // A listen keeps the album it was played from, which can have no track of
  // its own when the song was merged into a version on another release
  const listenedAlbums = new Set(
    await InfosModel.distinct("albumId", {
      albumId: { $in: albums.map((alb) => alb.id) },
    }),
  );
  const albumsToDelete = albums
    .filter((alb) => !listenedAlbums.has(alb.id))
    .map((alb) => alb._id);
  await AlbumModel.deleteMany({ _id: { $in: albumsToDelete } });

  const artists = await ArtistModel.aggregate([
    {
      $lookup: {
        as: "albums",
        from: "albums",
        localField: "id",
        foreignField: "artists",
      },
    },
    {
      $lookup: {
        as: "tracks",
        from: "tracks",
        localField: "id",
        foreignField: "artists",
      },
    },
    {
      $match: {
        $expr: {
          $and: [
            { $eq: [{ $size: "$albums" }, 0] },
            { $eq: [{ $size: "$tracks" }, 0] },
          ],
        },
      },
    },
  ]);

  // A listen keeps the artists of the version played, see albums above. A
  // blacklist keeps its artists too, or Settings could no longer list them.
  const artistIds = artists.map((art) => art.id);
  const [listenedArtists, blacklistedArtists] = await Promise.all([
    InfosModel.distinct("artistIds", { artistIds: { $in: artistIds } }),
    UserModel.distinct("settings.blacklistedArtists", {
      "settings.blacklistedArtists": { $in: artistIds },
    }),
  ]);
  const keptArtists = new Set([...listenedArtists, ...blacklistedArtists]);
  const artistsToDelete = artists
    .filter((art) => !keptArtists.has(art.id))
    .map((art) => art._id);
  await ArtistModel.deleteMany({ _id: { $in: artistsToDelete } });

  return { tracksToDelete, albumsToDelete, artistsToDelete };
};

export const getFirstInfo = async (userId: string) => {
  const infos = await InfosModel.find({ owner: userId })
    .sort({ played_at: "asc" })
    .limit(1);
  return infos[0];
};

export const getAllAdmins = () => UserModel.find({ admin: true });

export const setUserAdmin = (userId: string, admin: boolean) =>
  UserModel.findByIdAndUpdate(userId, { admin });

export const setUserPublicToken = (userId: string, token: string | null) =>
  UserModel.findByIdAndUpdate(userId, { publicToken: token });

export const blacklistArtist = (userId: string, artistId: string) =>
  UserModel.findByIdAndUpdate(userId, {
    $push: { "settings.blacklistedArtists": artistId },
  });

export const unblacklistArtist = (userId: string, artistId: string) =>
  UserModel.findByIdAndUpdate(userId, {
    $pull: { "settings.blacklistedArtists": artistId },
  });

// Removed listens stay stored, so the poller and the importers still see them
// as duplicates and do not record them again.
export const removeListens = (userId: string, infoIds: string[]) =>
  InfosModel.updateMany(
    {
      owner: new Types.ObjectId(userId),
      _id: { $in: infoIds.map((id) => new Types.ObjectId(id)) },
    },
    { $addToSet: { blacklistedBy: "listen" } },
  );

export const restoreListens = async (userId: string, infoIds?: string[]) => {
  const owned = {
    owner: new Types.ObjectId(userId),
    ...(infoIds
      ? { _id: { $in: infoIds.map((id) => new Types.ObjectId(id)) } }
      : { blacklistedBy: "listen" as const }),
  };
  const pulled = await InfosModel.updateMany(owned, {
    $pull: { blacklistedBy: "listen" },
  });
  await InfosModel.updateMany(
    {
      owner: new Types.ObjectId(userId),
      ...(infoIds
        ? { _id: { $in: infoIds.map((id) => new Types.ObjectId(id)) } }
        : {}),
      blacklistedBy: { $size: 0 },
    },
    { $unset: { blacklistedBy: 1 } },
  );
  return pulled.modifiedCount;
};

export const countRemovedListens = (userId: string) =>
  InfosModel.countDocuments({
    owner: new Types.ObjectId(userId),
    blacklistedBy: "listen",
  });

export const deleteInfos = (infoIds: string[]) =>
  InfosModel.deleteMany({
    _id: { $in: infoIds.map((id) => new Types.ObjectId(id)) },
  });
