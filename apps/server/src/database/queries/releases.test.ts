import { expect, test, vi } from "vitest";

import { findTracks } from "./discoveries";
import { countsOf, rankFastest, topSongsWithAlbum } from "./releases";

test("counts releases, day one, the first week and the median delay", () => {
  expect(
    countsOf([{ days: 0 }, { days: 3 }, { days: 9 }, { days: null }]),
  ).toStrictEqual({ releases: 4, dayOne: 1, firstWeek: 2, medianDays: 3 });
});

test("has no median without known delays", () => {
  expect(countsOf([])).toStrictEqual({
    releases: 0,
    dayOne: 0,
    firstWeek: 0,
    medianDays: null,
  });
});

test("ranks artists by median delay, more releases first on ties, 3 at least", () => {
  const rows = [
    ...[0, 2, 9].map((days) => ({ artist: "A", days })),
    ...[1, 1, 1, 1].map((days) => ({ artist: "B", days })),
    ...[0, 0].map((days) => ({ artist: "C", days })),
  ];
  expect(rankFastest(rows)).toStrictEqual([
    { artist: "B", releases: 4, medianDays: 1, dayOne: 0 },
    { artist: "A", releases: 3, medianDays: 2, dayOne: 1 },
  ]);
});

vi.mock("./discoveries", async (original) => ({
  ...(await original<typeof import("./discoveries")>()),
  findTracks: vi.fn(async (ids: string[]) =>
    ids
      .toReversed()
      .map((id) => ({ id, full_album: id === "b" ? null : { id } })),
  ),
}));

test("fills missing albums from the next batch in play order", async () => {
  const songs = ["d", "c", "b", "a"].map((id, index) => ({
    id,
    plays: index + 1,
  }));
  const top = await topSongsWithAlbum(songs, 2);
  expect(top.map(({ track, plays }) => [track.id, plays])).toStrictEqual([
    ["a", 4],
    ["c", 2],
  ]);
  expect(vi.mocked(findTracks).mock.calls).toStrictEqual([
    [["a", "b"]],
    [["c", "d"]],
  ]);
});
