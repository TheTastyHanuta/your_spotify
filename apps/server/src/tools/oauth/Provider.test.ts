import { expect, test, vi } from "vitest";

import { Spotify, tokensFrom } from "./Provider";

// Every request is counted in the database
vi.mock("../../database/queries/spotifyUsage", () => ({
  recordSpotifyRequest: () => {},
}));

const NOW = new Date("2026-11-01T12:00:00Z").getTime();

test("a new refresh token from Spotify is kept", () => {
  expect(
    tokensFrom(
      { access_token: "a", refresh_token: "r", expires_in: 3600 },
      NOW,
    ),
  ).toStrictEqual({
    accessToken: "a",
    refreshToken: "r",
    expiresIn: NOW + 3600 * 1000,
  });
});

test("without a new refresh token the stored one is left alone", () => {
  expect(
    tokensFrom({ access_token: "a", expires_in: 3600 }, NOW),
  ).toStrictEqual({ accessToken: "a", expiresIn: NOW + 3600 * 1000 });
});

test("token requests send their secrets as a form, not in the URL", async () => {
  // The queue is shared and waits between the two requests
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  const fetchMock = vi.fn<typeof fetch>(
    async () => new Response('{"access_token":"a","expires_in":3600}'),
  );
  vi.stubGlobal("fetch", fetchMock);
  const spotify = new Spotify("id", "s&=+", "scope", "https://api");
  const requests = [
    spotify.exchangeCode("code", "state"),
    spotify.refresh("r&=+"),
  ];
  await vi.runAllTimersAsync();
  await Promise.all(requests);
  vi.useRealTimers();

  const form = { "Content-Type": "application/x-www-form-urlencoded" };
  expect(
    fetchMock.mock.calls.map(([url, init]) => ({
      url: String(url),
      body: String(init?.body),
      headers: init?.headers,
    })),
  ).toStrictEqual([
    {
      url: "https://accounts.spotify.com/api/token",
      body: "grant_type=authorization_code&code=code&redirect_uri=https%3A%2F%2Fapi&client_id=id&client_secret=s%26%3D%2B&state=state",
      headers: form,
    },
    {
      url: "https://accounts.spotify.com/api/token",
      body: "grant_type=refresh_token&refresh_token=r%26%3D%2B",
      headers: {
        ...form,
        Authorization: `Basic ${Buffer.from("id:s&=+").toString("base64")}`,
      },
    },
  ]);
});
