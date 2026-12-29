import { beforeEach, describe, expect, test, vi } from "vitest";

import { countriesFrom, fetchCountries, parseRetryAfter } from "./genres";

const link = (id: string) => `https://open.spotify.com/artist/${id}`;
const url = (id: string, ...countries: (string | null)[]) => ({
  resource: link(id),
  relations: countries.map((country) => ({ artist: { country } })),
});

describe("countriesFrom", () => {
  test("reads a list of links, leaving out artists without a country", () => {
    expect([
      ...countriesFrom({
        urls: [url("a", "US"), url("b", null), url("c"), url("d", "XK")],
      }),
    ]).toStrictEqual([
      ["a", "US"],
      ["d", "XK"],
    ]);
  });

  test("reads the answer to a single link", () => {
    expect([...countriesFrom(url("a", "DE"))]).toStrictEqual([["a", "DE"]]);
  });

  test("skips codes that are no country on the map", () => {
    expect([
      ...countriesFrom({
        urls: [
          url("a", "XE"),
          url("b", "XW", "SE"),
          url("c", "SU"),
          url("d", "USA"),
        ],
      }),
    ]).toStrictEqual([["b", "SE"]]);
  });

  test("nothing found", () => {
    expect(countriesFrom(null).size).toBe(0);
  });
});

describe("fetchCountries", () => {
  const busy = (retryAfter: string) =>
    new Response("", { status: 503, headers: { "retry-after": retryAfter } });
  const found = () => new Response(JSON.stringify({ urls: [url("a", "US")] }));
  let waits: number[];

  // Timers fire at once and note how long they were for
  beforeEach(() => {
    waits = [];
    vi.stubGlobal("setTimeout", (callback: () => void, ms: number) => {
      waits.push(ms);
      queueMicrotask(callback);
    });
  });

  test("asks for all links in one request", async () => {
    const fetch = vi.fn(async (_: string) => found());
    vi.stubGlobal("fetch", fetch);
    expect([...(await fetchCountries(["a", "b"]))]).toStrictEqual([
      ["a", "US"],
    ]);
    expect(
      fetch.mock.calls.map(([asked]) =>
        new URL(asked).searchParams.getAll("resource"),
      ),
    ).toStrictEqual([[link("a"), link("b")]]);
  });

  test("tries again after the time a busy MusicBrainz asks for", async () => {
    const answers = [busy("2"), busy("5"), found()];
    vi.stubGlobal("fetch", async () => answers.shift());
    expect((await fetchCountries(["a"])).get("a")).toBe("US");
    expect(waits).toStrictEqual([1100, 2000, 1100, 5000, 1100]);
  });

  test("gives up after ten tries, or at once when asked to wait for long", async () => {
    const fetch = vi.fn(async () => busy("2"));
    vi.stubGlobal("fetch", fetch);
    await expect(fetchCountries(["a"])).rejects.toThrow("503");
    expect(fetch).toHaveBeenCalledTimes(10);

    fetch.mockClear();
    fetch.mockImplementation(async () => busy("3600"));
    await expect(fetchCountries(["a"])).rejects.toMatchObject({
      message: "MusicBrainz answered 503",
      retryAfterMs: 3_600_000,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test("a refused request says nothing about the artists", async () => {
    const fetch = vi.fn(async () => new Response("", { status: 403 }));
    vi.stubGlobal("fetch", fetch);
    await expect(fetchCountries(["a"])).rejects.toMatchObject({
      message: "MusicBrainz answered 403",
      retryAfterMs: 2000,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test("a 404 means none of the artists was found", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    expect((await fetchCountries(["a"])).size).toBe(0);
  });
});

test("retry-after as seconds, as a date, or missing", () => {
  const now = Date.parse("2026-12-29T12:00:00Z");
  expect(
    ["3600", "Tue, 29 Dec 2026 13:00:00 GMT", null, "soon"].map((header) =>
      parseRetryAfter(header, now),
    ),
  ).toStrictEqual([3_600_000, 3_600_000, 2000, 2000]);
});
