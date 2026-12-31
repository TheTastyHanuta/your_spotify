import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { keepFor } from "./keepFor";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

test("loads once until the value is too old", async () => {
  const load = vi.fn(async () => load.mock.calls.length);
  const get = keepFor(1000, load);
  expect(await Promise.all([get(), get()])).toStrictEqual([1, 1]);
  vi.advanceTimersByTime(999);
  expect(await get()).toBe(1);
  vi.advanceTimersByTime(1);
  expect(await get()).toBe(2);
});

test("a failure is kept too, so it isn't tried on every request", async () => {
  const load = vi.fn(() => Promise.reject(new Error("down")));
  const get = keepFor(1000, load);
  await expect(get()).rejects.toThrow("down");
  await expect(get()).rejects.toThrow("down");
  expect(load).toHaveBeenCalledTimes(1);
});
