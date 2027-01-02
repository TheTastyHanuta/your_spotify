import { describe, expect, test } from "vitest";

import { userOfSpotifyAccount } from "./user";

describe("userOfSpotifyAccount", () => {
  const old = { spotifyId: "anna" };
  const linked = { spotifyId: "ben", spotifyAccountId: "acc-ben" };

  test("finds a user without a stored account_id by id", () => {
    expect(
      userOfSpotifyAccount([old], { id: "anna", account_id: "acc-anna" }),
    ).toBe(old);
  });

  test("finds a user whose id changed by account_id", () => {
    expect(
      userOfSpotifyAccount([linked], { id: "ben2", account_id: "acc-ben" }),
    ).toBe(linked);
  });

  test("prefers the account_id over another user's matching id", () => {
    expect(
      userOfSpotifyAccount([old, linked], {
        id: "anna",
        account_id: "acc-ben",
      }),
    ).toBe(linked);
  });

  test("doesn't open the account of an id's previous owner", () => {
    expect(
      userOfSpotifyAccount([linked], { id: "ben", account_id: "acc-other" }),
    ).toBeUndefined();
  });

  test("falls back to the id when Spotify sends no account_id", () => {
    expect(userOfSpotifyAccount([old, linked], { id: "ben" })).toBe(linked);
    expect(userOfSpotifyAccount([old], { id: "new" })).toBeUndefined();
  });
});
