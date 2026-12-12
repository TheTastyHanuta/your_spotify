import { describe, expect, it } from "vitest";

import { oldNewNote, releasedText, releaseNote } from "./releaseNote";

const row = (releaseDate: string, days: number | null, firstPlay: string) => ({
  releaseDate,
  days,
  firstPlay,
});

// The current year is passed, so the tests don't depend on the clock
const note = (r: ReturnType<typeof row>) => releaseNote(r, 2026);

describe("releaseNote", () => {
  it("says day one", () => {
    expect(note(row("2026-03-14", 0, "2026-03-14T20:00:00Z"))).toBe(
      "Out Mar 14 · day one",
    );
  });
  it("rounds the delay down to days, weeks, months or years", () => {
    expect(note(row("2026-02-02", 1, "2026-02-03T12:00:00Z"))).toBe(
      "Out Feb 2 · 1 day later",
    );
    expect(note(row("2026-02-02", 21, "2026-02-23T12:00:00Z"))).toBe(
      "Out Feb 2 · 3 weeks later",
    );
    expect(note(row("2026-02-02", 7, "2026-02-09T12:00:00Z"))).toBe(
      "Out Feb 2 · 1 week later",
    );
    expect(note(row("2026-01-02", 60, "2026-03-03T12:00:00Z"))).toBe(
      "Out Jan 2 · 2 months later",
    );
    // Never fewer months than the weeks just before
    expect(note(row("2026-01-02", 56, "2026-02-27T12:00:00Z"))).toBe(
      "Out Jan 2 · 8 weeks later",
    );
  });
  it("adds the year to anything not from this year", () => {
    expect(note(row("2021-05-14", 0, "2021-05-14T12:00:00Z"))).toBe(
      "Out May 14, 2021 · day one",
    );
    expect(note(row("2021", null, "2021-03-04T12:00:00Z"))).toBe(
      "Out 2021 · first played Mar 4, 2021",
    );
    expect(note(row("2024-06-28", 800, "2026-09-06T12:00:00Z"))).toBe(
      "Out Jun 28, 2024 · 2 years later",
    );
  });
  it("gives the first play when the delay is unknown", () => {
    expect(note(row("2026", null, "2026-03-04T12:00:00Z"))).toBe(
      "Out 2026 · first played Mar 4",
    );
    expect(note(row("2026-05", null, "2026-06-04T12:00:00Z"))).toBe(
      "Out May 2026 · first played Jun 4",
    );
  });
});

describe("oldNewNote", () => {
  it("names the release year and the years until the first play", () => {
    expect(oldNewNote({ releaseDate: "2009-04-01", years: 17 })).toBe(
      "Out 2009 · first heard 17 years later",
    );
  });
});

describe("releasedText", () => {
  it("gives the full date and how soon it was first played", () => {
    expect(releasedText({ date: "2026-01-23", days: 5 })).toBe(
      "Released Jan 23, 2026 · first played 5 days later",
    );
    expect(releasedText({ date: "2026-02-13", days: 0 })).toBe(
      "Released Feb 13, 2026 · played on day one",
    );
  });
  it("leaves the delay out when unknown, and takes another label", () => {
    expect(releasedText({ date: "2009", days: null })).toBe("Released 2009");
    expect(
      releasedText({ date: "2024-06-28", days: null }, "First released"),
    ).toBe("First released Jun 28, 2024");
  });
});
