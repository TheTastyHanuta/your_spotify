import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { getUserFromField, replaceTokens } from "../../database";
import { SpotifyReauthRequiredError } from "../errors/Spotify";
import {
  ImportPausedError,
  importRun,
  pauseRequests,
} from "../importers/types";
import { spotifyProvider } from "../oauth/Provider";
import { HttpError } from "./queueHttpClient";
import {
  backgroundJob,
  banFactorOf,
  BudgetExceededError,
  nextSlowdownMs,
  slowdownMsOf,
  SpotifyAPI,
  turns,
  waitForBackgroundTurn,
  wakeBackgroundWaiters,
} from "./spotifyApi";

vi.mock("../../database", () => ({
  getUserFromField: vi.fn(),
  replaceTokens: vi.fn(),
}));

// With the default SPOTIFY_API_DELAY_MS of 2000
test("a job starts at 1.5 times the queue delay, or at the slowdown it was saved with", () => {
  expect(slowdownMsOf({})).toBe(3000);
  expect(slowdownMsOf({ slowdownMs: 7000 })).toBe(7000);
});

test("every ban slows a job down by half again, up to 16 times the queue delay", () => {
  expect(nextSlowdownMs({})).toBe(4500);
  expect(nextSlowdownMs({ slowdownMs: 4500 })).toBe(6750);
  expect(nextSlowdownMs({ slowdownMs: 30_000 })).toBe(32_000);
  expect(nextSlowdownMs({ slowdownMs: 32_000 })).toBe(32_000);
});

test("bans stretch a job's pace by its slowdown", () => {
  expect(banFactorOf(3000)).toBe(1);
  expect(banFactorOf(4500)).toBe(1.5);
  // Saved before the delay was raised
  expect(banFactorOf(2000)).toBe(1);
});

describe("background turns", () => {
  // 0.9 * 9600 = 8640 requests a day: one every 10 s
  let usage = { budget: 9600, used: 0, background: 0, until: null };
  const getUsage = async () => usage;
  // Whether the job got its turn yet
  const settled = (p: Promise<unknown>) => {
    let done = false;
    void p.then(() => (done = true));
    return () => done;
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 9)));
    turns.lastAdmission = 0;
    turns.waiters.clear();
    turns.wakes = 0;
    pauseRequests.clear();
    usage = { budget: 9600, used: 0, background: 0, until: null };
  });

  afterEach(() => {
    const timersLeft = vi.getTimerCount();
    vi.useRealTimers();
    // Every wait cleared its timer
    expect(timersLeft).toBe(0);
  });

  test("concurrent jobs go one pace apart", async () => {
    const first = settled(waitForBackgroundTurn(backgroundJob(3000), getUsage));
    const second = settled(
      waitForBackgroundTurn(backgroundJob(3000), getUsage),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect([first(), second()]).toStrictEqual([true, false]);
    await vi.advanceTimersByTimeAsync(9999);
    expect(second()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(second()).toBe(true);
  });

  test("a job slowed down by bans gets its turns while another job keeps asking", async () => {
    const slowed = backgroundJob(4500);
    await waitForBackgroundTurn(slowed, getUsage);
    const slowedTurn = settled(waitForBackgroundTurn(slowed, getUsage));
    // One turn every 10 s, asking again once its request is done
    const normal = backgroundJob(3000);
    let running = true;
    const keepAsking = async () => {
      while (running) {
        await waitForBackgroundTurn(normal, getUsage);
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    };
    const asking = keepAsking();
    await vi.advanceTimersByTimeAsync(14_999);
    expect(slowedTurn()).toBe(false);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(slowedTurn()).toBe(true);
    running = false;
    await vi.advanceTimersByTimeAsync(20_000);
    await asking;
  });

  test("a job slowed down by bans waits as many paces after its own turn", async () => {
    const slowed = backgroundJob(4500);
    await waitForBackgroundTurn(slowed, getUsage);
    const next = settled(waitForBackgroundTurn(slowed, getUsage));
    await vi.advanceTimersByTimeAsync(14_999);
    expect(next()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(next()).toBe(true);
  });

  test("a job's requests stay its slowdown apart when the pace is shorter", async () => {
    // One every 1 s
    usage = { ...usage, budget: 96_000 };
    const job = backgroundJob(3000);
    await waitForBackgroundTurn(job, getUsage);
    const next = settled(waitForBackgroundTurn(job, getUsage));
    await vi.advanceTimersByTimeAsync(2999);
    expect(next()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(next()).toBe(true);
  });

  test("a fractional pace reads the usage once per wait", async () => {
    // 86_400_000 / 4050 = 21_333.3 ms
    usage = { ...usage, budget: 4500 };
    let reads = 0;
    const counted = async () => {
      reads += 1;
      return usage;
    };
    await waitForBackgroundTurn(backgroundJob(3000), counted);
    const next = settled(waitForBackgroundTurn(backgroundJob(3000), counted));
    await vi.advanceTimersByTimeAsync(21_334);
    expect(next()).toBe(true);
    expect(reads).toBe(3);
  });

  test("a budget lowered under what was used ends a wait with the budget error", async () => {
    await waitForBackgroundTurn(backgroundJob(3000), getUsage);
    const waiting = waitForBackgroundTurn(backgroundJob(3000), getUsage);
    const caught = waiting.catch((e) => e);
    await vi.advanceTimersByTimeAsync(1000);
    usage = { ...usage, used: 600, budget: 500 };
    wakeBackgroundWaiters();
    await vi.advanceTimersByTimeAsync(0);
    expect(await caught).toBeInstanceOf(BudgetExceededError);
  });

  test("a used up budget throws before waiting", async () => {
    await waitForBackgroundTurn(backgroundJob(3000), getUsage);
    usage = { ...usage, used: 9600 };
    await expect(
      waitForBackgroundTurn(backgroundJob(3000), getUsage),
    ).rejects.toBeInstanceOf(BudgetExceededError);
  });

  test("a pause ends the wait of an import at once", async () => {
    await waitForBackgroundTurn(backgroundJob(3000), getUsage);
    const waiting = importRun.run("import-1", () =>
      waitForBackgroundTurn(backgroundJob(3000), getUsage),
    );
    const caught = waiting.catch((e) => e);
    await vi.advanceTimersByTimeAsync(1000);
    pauseRequests.add("import-1");
    wakeBackgroundWaiters();
    await vi.advanceTimersByTimeAsync(0);
    expect(await caught).toBeInstanceOf(ImportPausedError);
  });

  test("a wake during the usage read is not lost", async () => {
    await waitForBackgroundTurn(backgroundJob(3000), getUsage);
    let reads = 0;
    const wakeWhileReading = async () => {
      reads += 1;
      if (reads === 1) {
        usage = { ...usage, budget: 19_200 };
        wakeBackgroundWaiters();
        return { ...usage, budget: 9600 };
      }
      return usage;
    };
    const second = settled(
      waitForBackgroundTurn(backgroundJob(3000), wakeWhileReading),
    );
    await vi.advanceTimersByTimeAsync(5000);
    expect(second()).toBe(true);
  });

  test("a raised budget shortens a wait at once", async () => {
    await waitForBackgroundTurn(backgroundJob(3000), getUsage);
    const second = settled(
      waitForBackgroundTurn(backgroundJob(3000), getUsage),
    );
    await vi.advanceTimersByTimeAsync(6000);
    // One every 5 s
    usage = { ...usage, budget: 19_200 };
    wakeBackgroundWaiters();
    await vi.advanceTimersByTimeAsync(0);
    expect(second()).toBe(true);
  });

  test("without a share, jobs check again every minute until the other requests age out", async () => {
    usage = { ...usage, budget: 1000, used: 950, background: 0 };
    const waiting = settled(
      waitForBackgroundTurn(backgroundJob(3000), getUsage),
    );
    await vi.advanceTimersByTimeAsync(60_000);
    expect(waiting()).toBe(false);
    usage = { ...usage, used: 100 };
    await vi.advanceTimersByTimeAsync(60_000);
    expect(waiting()).toBe(true);
  });
});

describe("a refused refresh token", () => {
  const expired = {
    _id: "65f000000000000000000000",
    username: "u",
    spotifyId: "s",
    accessToken: "old access",
    refreshToken: "old refresh",
    expiresIn: 0,
  };
  // replaced: what the database holds when the token isn't the stored one
  // anymore, so the conditional update matches nothing
  const refreshWith = async (replaced: object | null) => {
    vi.mocked(getUserFromField)
      .mockReset()
      .mockResolvedValueOnce(expired as never)
      .mockResolvedValueOnce(replaced as never);
    vi.mocked(replaceTokens)
      .mockReset()
      .mockResolvedValue((replaced ? null : expired) as never);
    vi.spyOn(spotifyProvider, "refresh").mockRejectedValue(
      new HttpError({ status: 400, statusText: "", body: "invalid_grant" }),
    );
    const get = vi.fn(async () => ({ data: {} }));
    const getHttpClient = vi
      .spyOn(spotifyProvider, "getHttpClient")
      .mockReturnValue({ get } as never);
    await new SpotifyAPI(expired._id).raw("/me");
    return getHttpClient;
  };

  test("doesn't log the user out when it was replaced meanwhile", async () => {
    const getHttpClient = await refreshWith({ accessToken: "new access" });
    expect(getHttpClient).toHaveBeenCalledWith("new access");
  });

  test("asks for a new login when it is still the stored one", async () => {
    await expect(refreshWith(null)).rejects.toThrow(SpotifyReauthRequiredError);
    expect(replaceTokens).toHaveBeenCalledWith(expired._id, "old refresh", {
      accessToken: null,
      refreshToken: null,
      spotifyReauthRequired: true,
    });
  });
});
