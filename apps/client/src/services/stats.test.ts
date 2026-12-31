import { afterEach, describe, expect, test } from "vitest";

import { getAppropriateTimesplitFromRange } from "./date";
import {
  buildXYData,
  durationTicks,
  formatDurationTick,
  getLastPeriod,
  getPercentMore,
  msToDuration,
} from "./stats";
import { Timesplit } from "./types";

describe("getPercentMore", () => {
  test("percent more or less, rounded towards zero", () => {
    expect(getPercentMore(100, 150)).toBe(50);
    expect(getPercentMore(3, 4)).toBe(33);
    expect(getPercentMore(3, 5)).toBe(66);
    expect(getPercentMore(3, 2)).toBe(-33);
    expect(getPercentMore(10, 10)).toBe(0);
  });

  test("whole percentages come out whole", () => {
    expect(getPercentMore(100, 120)).toBe(20);
    expect(getPercentMore(100, 90)).toBe(-10);
    expect(getPercentMore(50, 57)).toBe(14);
  });

  test("from or to nothing is a full 100%", () => {
    expect(getPercentMore(0, 5)).toBe(100);
    expect(getPercentMore(5, 0)).toBe(-100);
    expect(getPercentMore(0, 0)).toBe(0);
  });
});

test("msToDuration leaves out the empty units", () => {
  const s = 1000;
  expect(msToDuration(0)).toBe("0s");
  expect(msToDuration(3 * 60 * s + 25 * s)).toBe("3m 25s");
  expect(msToDuration(60 * 60 * s)).toBe("1h");
  expect(msToDuration(((24 + 1) * 60 * 60 + 61) * s)).toBe("1d 1h 1m 1s");
});

describe("getLastPeriod", () => {
  test("a calendar unit compares with the same stretch one unit before", () => {
    const start = new Date(2026, 0, 1);
    const end = new Date(2026, 7, 4, 15);
    expect(getLastPeriod(start, end, "year")).toStrictEqual({
      start: new Date(2025, 0, 1),
      end: new Date(2025, 7, 4, 15),
      label: "this time last year",
    });
    expect(getLastPeriod(start, end, "day").label).toBe("this time yesterday");
  });

  test("a finished period compares with the whole one before", () => {
    // Not with 1–28 January
    expect(
      getLastPeriod(
        new Date(2026, 1, 1),
        new Date(2026, 1, 28, 23, 59, 59, 999),
        "month",
        true,
      ),
    ).toStrictEqual({
      start: new Date(2026, 0, 1),
      end: new Date(2026, 0, 31, 23, 59, 59, 999),
      label: "the month before",
    });
  });

  test("any other range compares with the range of the same length just before", () => {
    expect(
      getLastPeriod(new Date(2026, 3, 10), new Date(2026, 3, 20), "custom"),
    ).toStrictEqual({
      start: new Date(2026, 3, 0),
      end: new Date(2026, 3, 10),
      label: "the period before",
    });
  });
});

test("the chart unit follows the length of the range", () => {
  const day = 24 * 60 * 60 * 1000;
  const from = new Date(0);
  const timesplit = (days: number) =>
    getAppropriateTimesplitFromRange(from, new Date(days * day));
  expect([2, 2.1, 60, 61, 800, 801].map(timesplit)).toStrictEqual([
    Timesplit.hour,
    Timesplit.day,
    Timesplit.day,
    Timesplit.month,
    Timesplit.month,
    Timesplit.year,
  ]);
});

describe("buildXYData with another stats timezone", () => {
  // The browser asks for Nov 10-13. The server groups by day in the stats
  // timezone, so its days can start before or end after the browser's.
  const start = new Date(2026, 10, 10);
  const end = new Date(2026, 10, 13, 23, 59);
  const days = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => ({
      _id: { year: 2026, month: 11, day: from + i },
      value: from + i,
    }));
  const shown = (built: ReturnType<typeof buildXYData>) =>
    built.map((item) => [item.dateWithPrecision.date.getDate(), item.y]);

  test("keeps a day after the period (stats timezone ahead)", () => {
    expect(shown(buildXYData(days(10, 14), start, end))).toStrictEqual([
      [10, 10],
      [11, 11],
      [12, 12],
      [13, 13],
      [14, 14],
    ]);
  });

  test("keeps a day before the period (stats timezone behind)", () => {
    expect(shown(buildXYData(days(9, 13), start, end, true))).toStrictEqual([
      [9, 9],
      [10, 10],
      [11, 11],
      [12, 12],
      [13, 13],
    ]);
  });

  test("still fills empty days up to the end of the period", () => {
    const built = buildXYData(days(10, 11), start, end);
    expect(shown(built)).toStrictEqual([
      [10, 10],
      [11, 11],
      [12, 0],
      [13, 0],
    ]);
    expect(built.map((item) => item.x)).toStrictEqual([0, 1, 2, 3]);
  });
});

describe("buildXYData over a daylight saving change of the browser", () => {
  const browserTimezone = process.env.TZ;
  afterEach(() => {
    process.env.TZ = browserTimezone;
  });
  const hours = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => ({
      _id: { year: 2026, month: 3, day: 8, hour: from + i },
      value: from + i,
    }));

  test("keeps every hour of a stats timezone without the change", () => {
    // New York skips 02:00 on March 8 2026, Phoenix (the stats one) does not
    process.env.TZ = "America/New_York";
    const built = buildXYData(
      hours(2, 7),
      new Date(2026, 2, 8, 5),
      new Date(2026, 2, 8, 11),
      true,
    );
    expect(built.map((item) => [item.x, item.y])).toStrictEqual([
      [0, 2],
      [1, 3],
      [2, 4],
      [3, 5],
      [4, 6],
      [5, 7],
    ]);
  });

  test("adds no empty step for the hour the browser skips", () => {
    process.env.TZ = "America/New_York";
    const built = buildXYData(
      [1, 3].flatMap((hour) => hours(hour, hour)),
      new Date(2026, 2, 8, 0),
      new Date(2026, 2, 8, 4),
    );
    expect(
      built.map((item) => [item.dateWithPrecision.date.getHours(), item.y]),
    ).toStrictEqual([
      [0, 0],
      [1, 1],
      [3, 3],
      [4, 0],
    ]);
  });
});

describe("labels of a time axis", () => {
  const HOUR = 3600 * 1000;
  const labels = (max: number) => durationTicks(max).map(formatDurationTick);

  test("round steps from zero to above the highest value", () => {
    expect(labels(3.31 * HOUR)).toStrictEqual(["0", "1h", "2h", "3h", "4h"]);
    expect(labels(2.3 * HOUR)).toStrictEqual([
      "0",
      "30m",
      "1h",
      "1h 30m",
      "2h",
      "2h 30m",
    ]);
    expect(labels(18 * 60 * 1000)).toStrictEqual([
      "0",
      "5m",
      "10m",
      "15m",
      "20m",
    ]);
    expect(labels(87 * HOUR)).toStrictEqual([
      "0",
      "20h",
      "40h",
      "60h",
      "80h",
      "100h",
    ]);
  });

  test("no label comes twice, whatever the highest value is", () => {
    for (let max = 1000; max < 5000 * HOUR; max *= 1.07) {
      const all = labels(max);
      expect(new Set(all).size).toBe(all.length);
      expect(all.length).toBeGreaterThan(1);
      expect(all.length).toBeLessThan(7);
      expect(durationTicks(max).at(-1)).toBeGreaterThanOrEqual(max);
    }
  });
});
