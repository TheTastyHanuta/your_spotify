import type { RequestOutcome } from "../apis/queueHttpClient";
import { DAY_MS, dayIn, dayNumber, dayOfNumber } from "../date";

// What made a Spotify request
export const USAGE_SOURCES = [
  "polling",
  "import",
  "isrc",
  "albums",
  "auth",
  "other",
] as const;
export type UsageSource = (typeof USAGE_SOURCES)[number];

// The requests of one UTC hour, counted three times: by source, by outcome and
// by endpoint (endpointOf; hours counted before it was added have none).
// Spotify's quota counts one per item when a request names several IDs, so a
// batch lookup has to count its items as well.
export interface UsageHour {
  hour: Date;
  sources?: Partial<Record<UsageSource, number>>;
  outcomes?: Partial<Record<RequestOutcome, number>>;
  endpoints?: Record<string, number>;
}

export interface SpotifyBlock {
  until: Date;
  kind: "ban" | "quota";
}

export type UsageVerdict = "fine" | "watch" | "blocked";

export const HOUR_MS = 60 * 60 * 1000;
// Server errors and timeouts in 24 hours from which the verdict is "watch"
export const WATCH_ERRORS = 10;

const total = (counts: Partial<Record<string, number>> | undefined) =>
  Object.values(counts ?? {}).reduce<number>((a, b) => a + (b ?? 0), 0);

export function summarize(
  hours: UsageHour[],
  now: Date,
  timeZone: string,
  block: SpotifyBlock | null,
) {
  const byHour = new Map(hours.map((h) => [h.hour.getTime(), h]));
  // Hours before the first counted one are unknown, not quiet
  const first = Math.min(...hours.map((h) => h.hour.getTime()));
  const currentHour = Math.floor(now.getTime() / HOUR_MS) * HOUR_MS;

  // Sums over the hours starting in [from, to)
  const range = (from: number, to: number) => {
    const sums = { total: 0, limited: 0, retried: 0, bans: 0, errors: 0 };
    const sources: Partial<Record<UsageSource, number>> = {};
    const endpoints: Record<string, number> = {};
    for (let t = from; t < to; t += HOUR_MS) {
      const h = byHour.get(t);
      if (!h) {
        continue;
      }
      const o = h.outcomes ?? {};
      sums.total += total(o);
      sums.retried += o.retried429 ?? 0;
      sums.bans += (o.ban ?? 0) + (o.quota ?? 0);
      sums.limited += (o.retried429 ?? 0) + (o.ban ?? 0) + (o.quota ?? 0);
      sums.errors += o.error ?? 0;
      for (const [source, n] of Object.entries(h.sources ?? {})) {
        sources[source as UsageSource] =
          (sources[source as UsageSource] ?? 0) + (n ?? 0);
      }
      for (const [endpoint, n] of Object.entries(h.endpoints ?? {})) {
        endpoints[endpoint] = (endpoints[endpoint] ?? 0) + n;
      }
    }
    return { ...sums, sources, endpoints };
  };

  // The stat cells cover full hours, so the half-counted current hour does
  // not drag them down. "usual" averages the windows of the same length
  // before, leaving out those that start before counting did.
  const cell = (windowHours: number, windowsBefore: number) => {
    const span = windowHours * HOUR_MS;
    const value = range(currentHour - span, currentHour).total;
    let sum = 0;
    let count = 0;
    for (let i = 1; i <= windowsBefore; i += 1) {
      const end = currentHour - i * span;
      if (end - span < first) {
        break;
      }
      sum += range(end - span, end).total;
      count += 1;
    }
    return { value, usual: count > 0 ? sum / count : null };
  };

  // Rate limits, sources and the verdict include the current hour, so a 429
  // a minute ago shows. With hourly buckets "24 hours" covers 24 to 25 hours,
  // erring towards showing a problem.
  const recent = range(currentHour - 24 * HOUR_MS, currentHour + HOUR_MS);
  const week = range(currentHour - 168 * HOUR_MS, currentHour + HOUR_MS);
  let lastLimitedAt: number | null = null;
  for (const h of hours) {
    const o = h.outcomes ?? {};
    if ((o.retried429 ?? 0) + (o.ban ?? 0) + (o.quota ?? 0) > 0) {
      lastLimitedAt = Math.max(lastLimitedAt ?? 0, h.hour.getTime());
    }
  }

  const activeBlock = block && block.until > now ? block : null;
  let verdict: UsageVerdict = "fine";
  if (activeBlock) {
    verdict = "blocked";
  } else if (
    recent.retried > 0 ||
    recent.errors >= WATCH_ERRORS ||
    week.bans > 0
  ) {
    verdict = "watch";
  }

  // Days in the user's time zone. shortcut: hours are UTC hours, so in a
  // zone with a half-hour offset a day takes half an hour of its neighbour.
  const dayOf = dayIn(timeZone);
  const perDay = new Map<string, { total: number; limited: number }>();
  for (const h of hours) {
    const key = dayOf(h.hour);
    const o = h.outcomes ?? {};
    const day = perDay.get(key) ?? { total: 0, limited: 0 };
    day.total += total(o);
    day.limited += (o.retried429 ?? 0) + (o.ban ?? 0) + (o.quota ?? 0);
    perDay.set(key, day);
  }
  // Calendar arithmetic on the local date, independent of the zone
  const today = dayNumber(dayOf(now));
  const dayBefore = (n: number) => dayOfNumber(today - n);
  const dayEntry = (n: number) => {
    const day = dayBefore(n);
    return { day, ...(perDay.get(day) ?? { total: 0, limited: 0 }) };
  };

  const daily = Array.from({ length: 30 }, (_, i) => dayEntry(29 - i));
  // Weeks are the 7 days up to today and the blocks of 7 before
  const weekly = Array.from({ length: 12 }, (_, i) => {
    const days = Array.from({ length: 7 }, (_day, j) =>
      dayEntry((11 - i) * 7 + j),
    );
    return {
      from: days[6]!.day,
      to: days[0]!.day,
      total: days.reduce((a, e) => a + e.total, 0),
      limited: days.reduce((a, e) => a + e.limited, 0),
    };
  });
  const hourly = Array.from({ length: 48 }, (_, i) => {
    const hour = currentHour - (47 - i) * HOUR_MS;
    const sums = range(hour, hour + HOUR_MS);
    return { hour, total: sums.total, limited: sums.limited };
  });

  return {
    timeZone,
    verdict,
    block: activeBlock,
    retried24h: recent.retried,
    errors24h: recent.errors,
    bans7d: week.bans,
    counted: hours.length > 0,
    lastHour: cell(1, 168),
    last24h: cell(24, 28),
    last7d: cell(168, 4),
    limited7d: week.limited,
    lastLimitedAt,
    sources7d: week.sources,
    endpoints7d: week.endpoints,
    hourly,
    daily,
    weekly,
  };
}

export type UsageSummary = ReturnType<typeof summarize>;

// Spotify allows an app a few thousand requests a day and bans it until its
// daily reset once they are used up. Background jobs
// stay under this many, polling and the pages are never held back.
export const DEFAULT_DAILY_BUDGET = 4500;
export const BACKGROUND_SOURCES: UsageSource[] = ["import", "isrc"];
// A job that waited continues once this many requests are free again. An
// import stores its songs about every 45 lookups and fetches them again after
// a wait, so a few free requests would be spent without progress.
export const BUDGET_RESUME_ROOM = 250;
export const MIN_DAILY_BUDGET = 2 * BUDGET_RESUME_ROOM;

// Background jobs spread this part of the budget over the day, less what
// polling and the pages use, so all requests together stay under the budget
// without a burst. The window counts up to 25 hours, so they reach 0.9375 at
// most.
// Repeated in the client's SpotifyUsage.tsx
const PACE_TARGET = 0.9;

type BudgetCounts = { budget: number; used: number; background: number };

// Background requests a day, negative once the other requests use it up
export const backgroundShare = ({ budget, used, background }: BudgetCounts) =>
  PACE_TARGET * budget - Math.max(0, used - background);

// Milliseconds between two background requests, null while there is no share
export const backgroundPaceMs = (usage: BudgetCounts) => {
  const share = backgroundShare(usage);
  return share > 0 ? DAY_MS / share : null;
};

// The requests of the hours starting in the last 24 hours and the current
// one. Whenever Spotify's day resets, it counts no more than these. until is
// when enough hours leave that window to free BUDGET_RESUME_ROOM requests.
export function budgetUsage(hours: UsageHour[], now: Date, budget: number) {
  const currentHour = Math.floor(now.getTime() / HOUR_MS) * HOUR_MS;
  const counted = hours
    .filter((h) => {
      const t = h.hour.getTime();
      return t >= currentHour - 24 * HOUR_MS && t <= currentHour;
    })
    .sort((a, b) => a.hour.getTime() - b.hour.getTime());
  let used = 0;
  let background = 0;
  for (const h of counted) {
    used += total(h.outcomes);
    for (const source of BACKGROUND_SOURCES) {
      background += h.sources?.[source] ?? 0;
    }
  }
  let until: Date | null = null;
  let left = used;
  const target = Math.max(budget - BUDGET_RESUME_ROOM, 0);
  for (const h of counted) {
    if (left < budget && left <= target) {
      break;
    }
    left -= total(h.outcomes);
    // An hour is out of the window once the hour 25 hours after it starts
    until = new Date(h.hour.getTime() + 25 * HOUR_MS);
  }
  return { budget, used, background, until };
}

// The endpoint of a request without IDs or query, e.g. GET /tracks/{id}. With
// the method, because reading and creating playlists share a path. Requests to
// other hosts than the Web API start with the host's first part. It is a field
// name in UsageHour.endpoints: an ID left in would add one each, and a dot would
// nest it.
export function endpointOf(method: string, url: string) {
  const { host, pathname } = new URL(url);
  const path = pathname
    .replace(/^\/v1(?=\/)/, "")
    .replace(/^\/(tracks|albums|artists|playlists|users)\/[^/]+/, "/$1/{id}")
    .replace(/\/[0-9A-Za-z]{22}(?=\/|$)/g, "/{id}");
  const prefix = host === "api.spotify.com" ? "" : host.split(".")[0];
  return `${method.toUpperCase()} ${prefix}${path}`.replaceAll(".", "_");
}

// What led up to a rate limit at `at`: the requests of the hours starting in
// the 24 hours before and the current one by source and by endpoint, and those
// since the previous ban ended (null without one). Hourly buckets, so both may
// include up to an hour more; nothing is sent during a ban, so its last hour
// adds little to the second.
export function requestsBefore(
  hours: UsageHour[],
  at: Date,
  previousBanEnd: Date | null,
) {
  const currentHour = Math.floor(at.getTime() / HOUR_MS) * HOUR_MS;
  const from = previousBanEnd
    ? Math.floor(previousBanEnd.getTime() / HOUR_MS) * HOUR_MS
    : null;
  const requests24h: Partial<Record<UsageSource, number>> = {};
  const endpoints24h: Record<string, number> = {};
  let sinceBan = from === null ? null : 0;
  for (const h of hours) {
    const t = h.hour.getTime();
    if (t > currentHour) {
      continue;
    }
    if (t >= currentHour - 24 * HOUR_MS) {
      for (const [source, n] of Object.entries(h.sources ?? {})) {
        requests24h[source as UsageSource] =
          (requests24h[source as UsageSource] ?? 0) + (n ?? 0);
      }
      for (const [endpoint, n] of Object.entries(h.endpoints ?? {})) {
        endpoints24h[endpoint] = (endpoints24h[endpoint] ?? 0) + n;
      }
    }
    if (sinceBan !== null && from !== null && t >= from) {
      sinceBan += total(h.outcomes);
    }
  }
  return { requests24h, endpoints24h, sinceBan };
}
