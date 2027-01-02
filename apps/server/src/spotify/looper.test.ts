import { describe, expect, test } from "vitest";

import { RecentlyPlayedTrack } from "../database/schemas/track";
import { isStorable, latePlaysNote } from "./looper";

describe("isStorable", () => {
  const song = { id: "t", album: { id: "al" }, artists: [{ id: "ar" }] };
  const storable = (track: unknown) =>
    isStorable(track as RecentlyPlayedTrack["track"]);

  test("accepts a complete song", () => {
    expect(storable(song)).toBe(true);
  });

  test.each([
    ["no track", null],
    ["no id", { ...song, id: null }],
    ["no album", { ...song, album: undefined }],
    ["an album without id", { ...song, album: { id: null } }],
    ["no artists", { ...song, artists: undefined }],
    ["an empty artist list", { ...song, artists: [] }],
    [
      "an artist without id",
      { ...song, artists: [{ id: "ar" }, { id: null }] },
    ],
  ])("refuses %s", (_, track) => {
    expect(storable(track)).toBe(false);
  });
});

describe("latePlaysNote", () => {
  const now = Date.parse("2026-11-19T01:00:00.000Z");
  const minutesAgo = (minutes: number) => new Date(now - minutes * 60_000);

  test("says nothing when every play is recent", () => {
    expect(latePlaysNote([minutesAgo(3), minutesAgo(30)], now)).toBe("");
  });

  test("counts late plays and names the oldest", () => {
    expect(
      latePlaysNote([minutesAgo(3), minutesAgo(45), minutesAgo(190)], now),
    ).toBe(
      "; 2 played over 30 minutes ago, the oldest at 2026-11-18T21:50:00.000Z",
    );
  });
});
