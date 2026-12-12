import { describe, expect, it } from "vitest";

import {
  daysToFirstPlay,
  earliestRelease,
  inRange,
  median,
  releaseDatesByPrimary,
  releaseSpan,
  releaseYear,
} from "./releaseDates";

describe("earliestRelease", () => {
  it("drops invalid dates", () => {
    expect(earliestRelease(["", "0000", undefined, "2019-05-01"])).toBe(
      "2019-05-01",
    );
    expect(earliestRelease(["", "1899"])).toBeUndefined();
  });
  it("drops impossible calendar dates", () => {
    expect(
      earliestRelease([
        "2026-13",
        "2026-02-31",
        "2026-00",
        "2020-00-00",
        "2020-02-30",
      ]),
    ).toBeUndefined();
    expect(earliestRelease(["2024-02-29", "2026"])).toBe("2024-02-29");
  });
  it("takes the earliest year, then the most precise date in it", () => {
    expect(earliestRelease(["2026", "2026-03-14"])).toBe("2026-03-14");
    expect(earliestRelease(["2025", "2026-03-14"])).toBe("2025");
    expect(earliestRelease(["2024-06-28", "2026-10-23"])).toBe("2024-06-28");
    expect(earliestRelease(["2024-06", "2024-02-01", "2024-01-15"])).toBe(
      "2024-01-15",
    );
  });
});

describe("releaseSpan / inRange", () => {
  it("spans", () => {
    expect(releaseSpan("2026")).toStrictEqual(["2026-01-01", "2026-12-31"]);
    expect(releaseSpan("2024-02")).toStrictEqual(["2024-02-01", "2024-02-29"]);
    expect(releaseSpan("2026-03-14")).toStrictEqual([
      "2026-03-14",
      "2026-03-14",
    ]);
  });
  it("needs the whole span inside the inclusive range", () => {
    expect(inRange("2026-12-11", "2026-12-07", "2026-12-11")).toBe(true);
    expect(inRange("2026-12-06", "2026-12-07", "2026-12-11")).toBe(false);
    expect(inRange("2026", "2026-01-01", "2026-12-12")).toBe(false);
    expect(inRange("2026", "2026-01-01", "2026-12-31")).toBe(true);
    expect(inRange("2026-03", "2026-03-01", "2026-03-31")).toBe(true);
  });
  it("reads the year", () => {
    expect(releaseYear("2009-04-01")).toBe(2009);
  });
});

describe("daysToFirstPlay", () => {
  it("counts calendar days", () => {
    expect(daysToFirstPlay("2026-03-06", "2026-03-06", "2016-09-19")).toBe(0);
    expect(daysToFirstPlay("2026-02-27", "2026-03-02", "2016-09-19")).toBe(3);
  });
  it("is null without a reliable delay", () => {
    expect(daysToFirstPlay("2026", "2026-03-02", "2016-09-19")).toBeNull();
    expect(
      daysToFirstPlay("2010-01-01", "2017-01-01", "2016-09-19"),
    ).toBeNull();
    expect(
      daysToFirstPlay("2026-03-06", "2026-03-05", "2016-09-19"),
    ).toBeNull();
  });
});

describe("median", () => {
  it("rounds to whole days", () => {
    expect(median([])).toBeNull();
    expect(median([0, 1])).toBe(1);
    expect(median([3, 0, 10])).toBe(3);
  });
});

describe("releaseDatesByPrimary", () => {
  const albums = new Map([
    ["single", "2024-06-28"],
    ["lp", "2026-10-23"],
    ["bad", "0000"],
  ]);
  it("gives the primary its family's earliest date and unsets merged tracks", () => {
    expect(
      releaseDatesByPrimary(
        [
          { id: "p", album: "lp" },
          {
            id: "v",
            album: "single",
            mergedInto: "p",
            releaseDate: "2024-06-28",
          },
        ],
        albums,
      ),
    ).toStrictEqual({ set: new Map([["p", "2024-06-28"]]), unset: ["v"] });
  });
  it("follows chains", () => {
    expect(
      releaseDatesByPrimary(
        [
          { id: "p", album: "lp" },
          { id: "q", album: "lp", mergedInto: "p" },
          { id: "v", album: "single", mergedInto: "q" },
        ],
        albums,
      ).set.get("p"),
    ).toBe("2024-06-28");
  });
  it("writes nothing when stored values are right, and unsets a lost date", () => {
    expect(
      releaseDatesByPrimary(
        [{ id: "p", album: "lp", releaseDate: "2026-10-23" }],
        albums,
      ),
    ).toStrictEqual({ set: new Map(), unset: [] });
    expect(
      releaseDatesByPrimary(
        [{ id: "p", album: "bad", releaseDate: "2020" }],
        albums,
      ),
    ).toStrictEqual({ set: new Map(), unset: ["p"] });
  });
});
