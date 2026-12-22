import { Types } from "mongoose";
import { expect, test } from "vitest";

import type { User } from "../database/schemas/user";
import { guestUserOf } from "./guestUser";

const _id = new Types.ObjectId();
const firstListenedAt = new Date("2020-01-01T00:00:00Z");
const user: User = {
  _id,
  username: "owner",
  admin: true,
  spotifyId: "spotify-id",
  expiresIn: 1,
  accessToken: "access",
  refreshToken: "refresh",
  spotifyAuthDate: new Date(),
  spotifyReauthRequired: true,
  settings: {
    historyLine: true,
    preferredStatsPeriod: "month",
    nbElements: 10,
    metricUsed: "number",
    darkMode: "dark",
    atmosphere: "auto",
    timezone: "Europe/Berlin",
    dateFormat: "default",
    weekStartsOn: 1,
    blacklistedArtists: ["artist"],
  },
  lastImport: "import",
  publicToken: "share-token",
  firstListenedAt,
};

test("guests get what the pages need, no other field of the account", () => {
  // A field added to users later must not show up by itself
  const later = { ...user, somethingNew: "private" };
  expect(guestUserOf(later)).toStrictEqual({
    _id,
    username: "owner",
    publicToken: "share-token",
    firstListenedAt,
    settings: {
      historyLine: true,
      preferredStatsPeriod: "month",
      nbElements: 10,
      metricUsed: "number",
      darkMode: "dark",
      atmosphere: "auto",
      timezone: "Europe/Berlin",
      dateFormat: "default",
      weekStartsOn: 1,
    },
  });
});
