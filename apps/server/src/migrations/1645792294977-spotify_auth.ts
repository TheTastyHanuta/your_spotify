import { Types } from "mongoose";

import { getAllUsers, getFirstInfo, storeInUser } from "../database";
import { UserModel } from "../database/Models";
import { User } from "../database/schemas/user";
import { SpotifyMe } from "../tools/apis/spotifyApi";
import { logger } from "../tools/logger";
import { startMigration } from "../tools/migrations";
import { spotifyProvider } from "../tools/oauth/Provider";
import { deleteUser } from "../tools/user";

// Not with SpotifyAPI: it refuses accounts without a Spotify id, and discards
// the tokens Spotify doesn't accept anymore. This migration deletes accounts
// without tokens, so the next start would delete the account and its history.
async function readSpotifyId(userId: Types.ObjectId, refreshToken: string) {
  const infos = await spotifyProvider.refresh(refreshToken);
  await storeInUser("_id", userId, infos);
  const client = spotifyProvider.getHttpClient(infos.accessToken);
  const { data } = await client.get<SpotifyMe>("/me");
  return data.id;
}

export const up = async () => {
  startMigration("switch to spotify login");
  let allUsers = await getAllUsers(true);

  // Delete users that never linked Spotify. One with a Spotify id but no tokens
  // did: its login expired, and the next login finds the account by the id.
  const isLinked = (u: User) => Boolean(u.spotifyId || u.refreshToken);
  const toDelete: string[] = allUsers
    .filter((u) => !isLinked(u))
    .map((u) => u._id.toString());

  allUsers = allUsers.filter(isLinked);

  // Assign the spotify ID to each account having an access token
  // If an account is incorrect, just exit the migration
  // One by one: a refresh can replace the stored token, so none may be cut off
  // when another account fails
  for (const us of allUsers) {
    if (us.spotifyId || !us.refreshToken) {
      continue;
    }
    try {
      us.spotifyId = await readSpotifyId(us._id, us.refreshToken);
    } catch (e) {
      logger.error(
        `Could not get the Spotify id of ${us.username}, YourSpotify won't launch. Nothing was deleted, it tries again at the next start. If Spotify doesn't accept the login of this account anymore (invalid_grant), set its spotifyId in the users collection to the username shown on its Spotify account page.`,
      );
      throw e;
    }
  }

  // Builds a record that lists every account that have the same SpotifyID
  // Deletes account that have no spotify id, they are not initialized
  const usersWithSameSpotifyID = allUsers.reduce<Record<string, User[]>>(
    (acc, curr) => {
      const { spotifyId } = curr;
      if (!spotifyId) {
        toDelete.push(curr._id.toString());
        return acc;
      }
      const existing = acc[spotifyId];
      if (existing) {
        existing.push(curr);
      } else {
        acc[spotifyId] = [curr];
      }
      return acc;
    },
    {},
  );

  // Deletes all the user marked as to be deleted
  await Promise.all(toDelete.map((d) => deleteUser(d)));

  const userWithMultiple = Object.values(usersWithSameSpotifyID).filter(
    (arr) => arr.length > 1,
  );

  // For each Spotify ID that have more than one account
  // Keep the one that has the oldest first song listened
  const promises = userWithMultiple.map(async (users) => {
    const firsts = await Promise.all(
      users.map((u) => getFirstInfo(u._id.toString())),
    );
    let min = new Date(3000, 1, 1).getTime();
    let chosen = 0;
    for (let i = 0; i < firsts.length; i += 1) {
      const first = firsts[i];
      if (first) {
        const ms = first.played_at.getTime();
        if (ms < min) {
          min = ms;
          chosen = i;
        }
      }
    }
    const duplicates = users.filter((_, k) => k !== chosen);
    await Promise.all(duplicates.map((d) => deleteUser(d._id.toString())));
  });
  await Promise.all(promises);

  // Not before the duplicates are gone, the ids are unique in the database
  for (const { _id, spotifyId } of allUsers) {
    await storeInUser("_id", _id, { spotifyId });
  }

  // Unsets the password from every account since you login with Spotify now
  // Unsets the activated field since now account are linked to Spotify
  await UserModel.updateMany(
    {},
    { $unset: { password: 1, activated: 1 } },
    { strict: false },
  );
  await UserModel.ensureIndexes();
};

export const down = async () => {};
