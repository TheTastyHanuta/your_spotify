import { expect, test } from "vitest";

import { getFirstListenedAt } from "./user";

test("all time starts on the day of the first play, not a day earlier", () => {
  const first = new Date(2026, 11, 21, 10, 18, 58);
  expect(getFirstListenedAt(first)).toStrictEqual(new Date(2026, 11, 21));
  // The caller's date stays as it is
  expect(first).toStrictEqual(new Date(2026, 11, 21, 10, 18, 58));
});

test("a first play at midnight is still after the start", () => {
  const first = new Date(2026, 11, 21);
  expect(getFirstListenedAt(first).getTime()).toBeLessThan(first.getTime());
});
