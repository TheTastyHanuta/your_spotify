// Release dates as Spotify stores them: "YYYY", "YYYY-MM" or "YYYY-MM-DD"
import { primaryIdOf } from "./canonicalTracks";
import { dayNumber, dayOfNumber } from "./date";

const VALID = /^\d{4}(-\d{2}(-\d{2})?)?$/;

export const releaseYear = (date: string) => Number(date.slice(0, 4));

// Spotify also has "" and "0000"; a month or day must exist in the calendar
export const isValidRelease = (
  date: string | undefined | null,
): date is string => {
  if (
    typeof date !== "string" ||
    !VALID.test(date) ||
    releaseYear(date) <= 1900
  ) {
    return false;
  }
  const day = `${date}-01-01`.slice(0, 10);
  const n = dayNumber(day);
  return Number.isFinite(n) && dayOfNumber(n) === day;
};

// The earliest year, then the most precise date of it: a year-only duplicate
// must not hide the day of the single
export function earliestRelease(dates: (string | undefined | null)[]) {
  const valid = dates.filter(isValidRelease);
  if (valid.length === 0) {
    return undefined;
  }
  const year = Math.min(...valid.map(releaseYear));
  const ofYear = valid.filter((date) => releaseYear(date) === year);
  const precision = Math.max(...ofYear.map((date) => date.length));
  return ofYear.filter((date) => date.length === precision).sort()[0];
}

// First and last day of the release, inclusive
export function releaseSpan(date: string): [string, string] {
  if (date.length === 10) {
    return [date, date];
  }
  if (date.length === 7) {
    const [year, month] = date.split("-").map(Number) as [number, number];
    const next =
      month === 12
        ? `${year + 1}-01-01`
        : `${year}-${String(month + 1).padStart(2, "0")}-01`;
    return [`${date}-01`, dayOfNumber(dayNumber(next) - 1)];
  }
  return [`${date}-01-01`, `${date}-12-31`];
}

// The whole release lies in the inclusive days: a year-only date only counts
// for a range covering its whole year
export const inRange = (date: string, fromDay: string, toDay: string) => {
  const [first, last] = releaseSpan(date);
  return first >= fromDay && last <= toDay;
};

// Days from the release to the first play's day. Unknown when the release has
// no day, came out before the listening history starts, or after the first
// play (Spotify swapped the album)
export function daysToFirstPlay(
  releaseDate: string,
  firstPlayDay: string,
  historyStartDay: string,
) {
  if (releaseDate.length !== 10 || releaseDate < historyStartDay) {
    return null;
  }
  const days = dayNumber(firstPlayDay) - dayNumber(releaseDate);
  return days < 0 ? null : days;
}

export function median(values: number[]) {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return Math.round(
    sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2,
  );
}

interface StoredTrack {
  id: string;
  album: string;
  mergedInto?: string;
  releaseDate?: string;
}

// Each primary's earliest release among its own album and those of the tracks
// merged into it, as the changes to the stored values
export function releaseDatesByPrimary(
  tracks: StoredTrack[],
  albumDates: Map<string, string>,
) {
  const byId = new Map(tracks.map((track) => [track.id, track]));
  const datesByPrimary = new Map<string, string[]>();
  for (const track of tracks) {
    const primary = primaryIdOf(track, byId);
    const dates = datesByPrimary.get(primary) ?? [];
    dates.push(albumDates.get(track.album) ?? "");
    datesByPrimary.set(primary, dates);
  }
  const set = new Map<string, string>();
  const unset: string[] = [];
  for (const track of tracks) {
    const date = datesByPrimary.has(track.id)
      ? earliestRelease(datesByPrimary.get(track.id)!)
      : undefined;
    if (date && date !== track.releaseDate) {
      set.set(track.id, date);
    } else if (!date && track.releaseDate !== undefined) {
      unset.push(track.id);
    }
  }
  return { set, unset };
}
