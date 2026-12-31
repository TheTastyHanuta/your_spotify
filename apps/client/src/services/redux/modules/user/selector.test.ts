import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { RootState } from "../..";
import { resetPresetDates } from "../../../intervals";
import {
  selectIntervalDetail,
  selectRawAllInterval,
  selectRawIntervalDetail,
} from "./selector";
import { ReduxIntervalDetail } from "./types";

// Needs a browser, and nothing here uses it
vi.mock("../../../tools", () => ({}));

const stateWith = (intervalDetail: ReduxIntervalDetail) =>
  ({ user: { user: null, intervalDetail } }) as unknown as RootState;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 21, 15, 30));
  resetPresetDates();
});

afterEach(() => {
  vi.useRealTimers();
});

test("periods that end now move on, although nothing in the store changed", () => {
  const state = stateWith({ type: "preset", index: 0 });
  const selectors = [selectRawIntervalDetail, selectRawAllInterval];

  const before = selectors.map((select) => select(state));
  // The same objects within the minute: pages load again when they change
  vi.setSystemTime(new Date(2026, 10, 21, 15, 30, 30));
  selectors.forEach((select, i) => expect(select(state)).toBe(before[i]));

  const later = new Date(2026, 10, 21, 15, 40);
  vi.setSystemTime(later);
  expect(selectors.map((select) => select(state).interval)).toStrictEqual(
    before.map(({ interval }) => ({ ...interval, end: later })),
  );
});

test("yesterday is two days back after midnight", () => {
  const state = stateWith({ type: "preset", index: 0, start: "2026-11-20" });
  expect(selectIntervalDetail(state)).toHaveProperty("offset", -1);
  vi.setSystemTime(new Date(2026, 10, 22, 0, 5));
  expect(selectIntervalDetail(state)).toHaveProperty("offset", -2);
});
