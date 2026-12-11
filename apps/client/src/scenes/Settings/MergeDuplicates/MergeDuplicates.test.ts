import { expect, test } from "vitest";

import {
  hasArtistMismatch,
  isGroupIncluded,
  summarizeSelectedMerge,
} from "./selection";

const track = (id: string, artist: string, plays: number) => ({
  id,
  name: id,
  artist,
  album: "",
  albumImages: [],
  plays,
});

test("hasArtistMismatch detects secondary tracks by another artist", () => {
  const clean = {
    isrc: "SE5VF1800736",
    primary: track("a", "Coolio", 50),
    secondaries: [track("b", "Coolio", 10)],
  };
  const mismatched = {
    isrc: "USTB10400128",
    primary: track("a", "Coolio", 50),
    secondaries: [track("b", "Coolio", 10), track("c", "Apashe", 5)],
  };
  expect(hasArtistMismatch(clean)).toBe(false);
  expect(hasArtistMismatch(mismatched)).toBe(true);
});

test("mismatched groups default to skipped, even if a mismatch appears later", () => {
  const group = {
    isrc: "USTB10400128",
    primary: track("a", "Coolio", 50),
    secondaries: [track("b", "Apashe", 5)],
  };
  expect(isGroupIncluded(group, {})).toBe(false);
  expect(isGroupIncluded(group, { USTB10400128: true })).toBe(true);
});

test("summarizeSelectedMerge returns approved groups with exact track ids", () => {
  const groups = [
    {
      isrc: "CLEAN1",
      primary: track("a", "Artist A", 40),
      secondaries: [track("b", "Artist A", 12), track("c", "Artist A", 3)],
    },
    {
      isrc: "BAD1",
      primary: track("d", "Coolio", 50),
      secondaries: [track("e", "Apashe", 7)],
    },
  ];
  expect(summarizeSelectedMerge(groups, {})).toStrictEqual({
    groupCount: 1,
    tracksToMerge: 2,
    listensToRepoint: 15,
    skippedCount: 1,
    approvedGroups: [{ isrc: "CLEAN1", trackIds: ["a", "b", "c"] }],
  });
  expect(
    summarizeSelectedMerge(groups, { CLEAN1: false, BAD1: true }),
  ).toStrictEqual({
    groupCount: 1,
    tracksToMerge: 1,
    listensToRepoint: 7,
    skippedCount: 1,
    approvedGroups: [{ isrc: "BAD1", trackIds: ["d", "e"] }],
  });
});
