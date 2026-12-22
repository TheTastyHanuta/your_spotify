import { expect, test } from "vitest";

import { isSnowing } from "./atmosphere";

test.each([
  ["snow", false, true],
  ["auto", true, true],
  ["auto", false, false],
  ["auto", undefined, false],
  ["off", true, false],
] as const)(
  "atmosphere %s with Christmas music %s: snowing is %s",
  (atmosphere, christmasMusic, snowing) => {
    expect(isSnowing(atmosphere, christmasMusic)).toBe(snowing);
  },
);
