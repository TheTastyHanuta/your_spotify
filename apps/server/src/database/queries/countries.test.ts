import { expect, test } from "vitest";

import { groupByCountry } from "./countries";

const row = (id: string, plays: number, mbCountry?: string) => ({
  artist: { id, name: id, images: [], mbCountry },
  plays,
});

test("groups the artists by country, most played country first", () => {
  expect(
    groupByCountry([
      row("a", 5, "SE"),
      row("b", 4, "US"),
      row("c", 3, "US"),
      row("d", 2),
      { plays: 1 },
    ]),
  ).toStrictEqual({
    totalPlays: 15,
    coveredPlays: 12,
    countries: [
      {
        country: "US",
        plays: 7,
        artists: 2,
        top: [
          { artist: { id: "b", name: "b", images: [] }, plays: 4 },
          { artist: { id: "c", name: "c", images: [] }, plays: 3 },
        ],
      },
      {
        country: "SE",
        plays: 5,
        artists: 1,
        top: [{ artist: { id: "a", name: "a", images: [] }, plays: 5 }],
      },
    ],
  });
});

test("counts all artists of a country but keeps the first eight", () => {
  const [country] = groupByCountry(
    Array.from({ length: 20 }, (_, index) => row(`${index}`, 20 - index, "DE")),
  ).countries;
  expect(country!.artists).toBe(20);
  expect(country!.top.map(({ artist }) => artist.id)).toStrictEqual([
    ..."01234567",
  ]);
});
