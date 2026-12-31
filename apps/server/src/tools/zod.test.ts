import { expect, test } from "vitest";

import { objectId, spotifyId, timezone } from "./zod";

const valid = (
  schema: { safeParse: (value: unknown) => { success: boolean } },
  values: unknown[],
) => values.filter((value) => schema.safeParse(value).success);

test("ids of the database", () => {
  const id = "65f0c0ffee65f0c0ffee65f0";
  expect(
    valid(objectId, [id, "me", "", `${id}0`, `${id}\n`, { $ne: 1 }]),
  ).toStrictEqual([id]);
});

test("Spotify ids can't lead to another address", () => {
  const id = "37i9dQZF1DXcBWIGoYBM5M";
  expect(
    valid(spotifyId, [id, `${id}/followers`, "../me/tracks?", ""]),
  ).toStrictEqual([id]);
});

test("timezones", () => {
  expect(
    valid(timezone, ["Europe/Warsaw", "UTC", "$username", "Mars/Base", ""]),
  ).toStrictEqual(["Europe/Warsaw", "UTC"]);
});
