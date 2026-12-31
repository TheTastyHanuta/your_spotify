import { describe, expect, test } from "vitest";

import { IsrcMergeState } from "../../../services/apis/api";
import { duplicatesStatus, lookupControl, lookupPhase } from "./lookup";

const NOW = Date.parse("2026-12-11T12:00:00Z");
const LATER = "2026-12-11T13:00:00Z";
const EARLIER = "2026-12-11T11:00:00Z";

type Job = NonNullable<IsrcMergeState["job"]>;
const job = (fields: Partial<Job> = {}): Job => ({
  applying: false,
  ...fields,
});
const progress = (remaining: number, checked = 0) => ({
  checked,
  found: checked,
  none: 0,
  remaining,
  songs: 100,
  songsWithIsrc: 100 - remaining,
});
const noPlan = {
  groups: [],
  tracksToMerge: 0,
  listensToRepoint: 0,
  isrcsToStore: 0,
};

describe("lookupPhase and lookupControl", () => {
  test.each([
    ["no job", null, 5, false, "not-started", "Start"],
    [
      "created by a merge",
      job({ stoppedReason: "not-started" }),
      0,
      false,
      "not-started",
      "Start",
    ],
    [
      "login expired",
      job({ stoppedReason: "reauth" }),
      5,
      false,
      "reauth",
      "Restart",
    ],
    [
      "admin deleted",
      job({ stoppedReason: "user-missing" }),
      5,
      false,
      "user-missing",
      "Restart",
    ],
    [
      "Spotify sends no ISRCs",
      job({ stoppedReason: "no-isrcs" }),
      5,
      false,
      "no-isrcs",
      "Restart",
    ],
    [
      "paused with songs left",
      job({ stoppedReason: "paused" }),
      5,
      false,
      "paused",
      "Resume",
    ],
    [
      "paused with nothing left",
      job({ stoppedReason: "paused" }),
      0,
      false,
      "paused",
      "Resume",
    ],
    ["on with nothing left", job(), 0, false, "idle", "Pause"],
    [
      "budget used up",
      job({ rateLimitedUntil: LATER, budgetWait: true }),
      5,
      false,
      "budget-wait",
      "Pause",
    ],
    [
      "blocked by Spotify",
      job({ rateLimitedUntil: LATER }),
      5,
      false,
      "rate-limited",
      "Pause",
    ],
    [
      "block over",
      job({ rateLimitedUntil: EARLIER }),
      5,
      false,
      "running",
      "Pause",
    ],
    ["import running", job(), 5, true, "import", "Pause"],
    ["running", job(), 5, false, "running", "Pause"],
  ] as const)("%s", (_, j, remaining, importRunning, phase, label) => {
    const got = lookupPhase(
      { job: j, progress: progress(remaining), importRunning },
      NOW,
    );
    expect(got).toBe(phase);
    expect(lookupControl(got).label).toBe(label);
  });
});

describe("duplicatesStatus", () => {
  const group = {
    isrc: "X",
    primary: {
      id: "a",
      name: "",
      artist: "",
      album: "",
      albumImages: [],
      plays: 1,
    },
    secondaries: [],
  };

  test("groups to review come first, then ISRCs to store", () => {
    expect(
      duplicatesStatus({
        job: null,
        progress: progress(0),
        plan: { ...noPlan, groups: [group] },
      }),
    ).toBe("groups");
    expect(
      duplicatesStatus({
        job: null,
        progress: progress(0),
        plan: { ...noPlan, isrcsToStore: 3 },
      }),
    ).toBe("store");
  });

  test("nothing left to look up means none, even if never started", () => {
    expect(
      duplicatesStatus({ job: null, progress: progress(0), plan: noPlan }),
    ).toBe("none");
  });

  test("songs left: none so far once anything was looked up", () => {
    expect(
      duplicatesStatus({ job: job(), progress: progress(5), plan: noPlan }),
    ).toBe("none-so-far");
    expect(
      duplicatesStatus({ job: null, progress: progress(5, 10), plan: noPlan }),
    ).toBe("none-so-far");
    expect(
      duplicatesStatus({ job: null, progress: progress(5), plan: noPlan }),
    ).toBe("start");
  });
});
