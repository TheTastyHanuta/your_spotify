import { ExpandMore } from "@mui/icons-material";
import { Input, Skeleton } from "@mui/material";
import clsx from "clsx";
import { useState } from "react";
import {
  Bar,
  BarChart,
  LabelList,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

import LoadingButton from "../../../components/LoadingButton";
import Section from "../../../components/Section";
import StatStrip, { formatDelta } from "../../../components/StatStrip";
import Text from "../../../components/Text";
import ChartTooltip from "../../../components/Tooltip";
import {
  api,
  SpotifyLimitEvent,
  SpotifyUsageResponse,
  UsageSource,
} from "../../../services/apis/api";
import { DateFormatter } from "../../../services/date";
import { useAPI } from "../../../services/hooks/hooks";
import { alertMessage } from "../../../services/redux/modules/message/reducer";
import { useAppDispatch } from "../../../services/redux/tools";
import { ShareRow } from "../../Taste/rows";
import SettingLine from "../SettingLine";

import s from "./index.module.css";

type Range = "hours" | "days" | "weeks";
const RANGES: { value: Range; label: string }[] = [
  { value: "hours", label: "48 hours" },
  { value: "days", label: "30 days" },
  { value: "weeks", label: "12 weeks" },
];

const SOURCES: { source: UsageSource; label: string; title: string }[] = [
  {
    source: "polling",
    label: "Polling",
    title: "Recently played, fetched for every user every 2 minutes",
  },
  { source: "import", label: "Imports", title: "Spotify data-export imports" },
  {
    source: "isrc",
    label: "ISRC lookups",
    title: "Lookups for merging duplicate songs (Settings, Admin)",
  },
  {
    source: "albums",
    label: "Album tracklists",
    title:
      "An album's songs, fetched once when its page is first opened, to show plays from other releases",
  },
  {
    source: "auth",
    label: "Logins, tokens",
    title: "Logins and access-token refreshes",
  },
  { source: "other", label: "Other", title: "Playlists, player and the rest" },
];

const SPLITS = [
  { value: "source", label: "By source" },
  { value: "endpoint", label: "By endpoint" },
];

const num = (value: number) => (
  <span className="num">{value.toLocaleString()}</span>
);

interface Point {
  // Unique per bar: hour labels repeat over 48 hours, and recharts matches
  // the tooltip to the first bar with the same axis value
  key: string;
  x: string;
  label: string;
  y: number;
  limited: number;
}

// Days arrive as local dates ("2026-10-29"), read them as such
const dayDate = (day: string) => new Date(`${day}T12:00:00Z`);
const dayLabel = (day: string) =>
  new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(dayDate(day));

function points(usage: SpotifyUsageResponse, range: Range): Point[] {
  if (range === "hours") {
    const hour = new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: usage.timeZone,
    });
    const long = new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: usage.timeZone,
    });
    return usage.hourly.map((h) => ({
      key: String(h.hour),
      x: hour.format(h.hour),
      label: long.format(h.hour),
      y: h.total,
      limited: h.limited,
    }));
  }
  if (range === "days") {
    return usage.daily.map((d) => ({
      key: d.day,
      x: dayLabel(d.day),
      label: DateFormatter.toWeekdayDayMonthYear(dayDate(d.day)),
      y: d.total,
      limited: d.limited,
    }));
  }
  return usage.weekly.map((w) => ({
    key: w.from,
    x: dayLabel(w.to),
    label: `${dayLabel(w.from)} – ${dayLabel(w.to)}`,
    y: w.total,
    limited: w.limited,
  }));
}

// A dot above the bars of periods with a rate limit
function LimitMark(props: {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  value?: unknown;
}) {
  if (!props.value) {
    return null;
  }
  const x = Number(props.x) + Number(props.width) / 2;
  return <circle cx={x} cy={Number(props.y) - 7} r={3} className={s.mark} />;
}

function Verdict({ usage }: { usage: SpotifyUsageResponse }) {
  const reasons: string[] = [];
  if (usage.bans7d > 0) {
    reasons.push(
      "Spotify blocked all requests for a while in the last 7 days.",
    );
  }
  if (usage.retried24h > 0) {
    reasons.push(
      `Spotify asked the server to slow down ${usage.retried24h.toLocaleString()} ${usage.retried24h === 1 ? "time" : "times"} in the last 24 hours, the requests were retried.`,
    );
  }
  if (usage.errors24h >= 10) {
    reasons.push(
      `${usage.errors24h.toLocaleString()} requests failed with a Spotify server error or a timeout in the last 24 hours.`,
    );
  }

  let title = "All fine";
  let text: string;
  if (usage.verdict === "blocked" && usage.block) {
    title = "Blocked";
    const until = DateFormatter.toDateTime(new Date(usage.block.until));
    text = `${
      usage.block.kind === "quota"
        ? `The request quota of the Spotify app is used up, Spotify is blocking requests until ${until}.`
        : `Spotify is blocking requests until ${until}.`
    } Polling, imports and lookups continue on their own afterwards.`;
  } else if (usage.verdict === "watch") {
    title = "Watch";
    text = reasons.join(" ");
  } else if (!usage.counted) {
    text = "No requests to Spotify counted yet.";
  } else {
    text =
      usage.limited7d === 0
        ? "No rate limits in the last 7 days."
        : "No rate limits in the last 24 hours.";
  }

  return (
    <div className={s.verdict} role="status">
      <h2 className={clsx(s.verdictTitle, usage.verdict !== "fine" && s.warn)}>
        {title}
      </h2>
      <Text size="normal" greyed>
        {text}
      </Text>
    </div>
  );
}

const usualNote = (cell: SpotifyUsageResponse["lastHour"], what: string) => {
  const delta = formatDelta(cell.usual ?? undefined, cell.value);
  if (delta === null) {
    return undefined;
  }
  return (
    <>
      <span className="num">
        {delta > 0 ? "+" : delta < 0 ? "−" : "±"}
        {Math.abs(delta)}%
      </span>{" "}
      vs usual {what}
    </>
  );
};

// Spotify bans the app until its daily reset once a few thousand requests a
// day are used up, so imports and duplicate lookups stay under this
function Budget({ usage }: { usage: SpotifyUsageResponse["budget"] }) {
  const dispatch = useAppDispatch();
  const [saved, setSaved] = useState(usage.budget);
  const [value, setValue] = useState(String(usage.budget));
  const [saving, setSaving] = useState(false);
  const parsed = Number(value);
  // Also none while polling and the pages use the 90% of the budget that
  // background jobs spread over the day (backgroundShare on the server)
  const noRoom =
    usage.used >= saved || 0.9 * saved <= usage.used - usage.background;
  // The server's minimum, below it an import has too little room to store
  // anything between waits
  const valid = value !== "" && Number.isInteger(parsed) && parsed >= 500;

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api.setGlobalPreferences({
        spotifyDailyBudget: parsed,
      });
      setSaved(data.spotifyDailyBudget);
    } catch (e) {
      console.error(e);
      dispatch(
        alertMessage({ level: "error", message: "Could not save the budget" }),
      );
    }
    setSaving(false);
  };

  return (
    <Section
      title="Daily request budget"
      info="Imports and duplicate lookups spread their requests over the day, so that all requests together use about 90% of the budget. Requests are counted in whole hours.">
      <SettingLine
        left={
          <>
            {num(usage.used)} of {num(saved)} requests used in the last 24 hours
            {noRoom && ", none left for imports and duplicate lookups"}
          </>
        }
        right={
          <>
            <Input
              className={s.budgetInput}
              type="number"
              inputProps={{ min: 500, step: 500, "aria-label": "Daily budget" }}
              value={value}
              onChange={(ev) => setValue(ev.target.value)}
            />
            <LoadingButton
              variant="contained"
              loading={saving}
              disabled={!valid || parsed === saved}
              onClick={save}>
              Save
            </LoadingButton>
          </>
        }
      />
      <Text element="p" size="normal" greyed className={s.note}>
        The most requests this server should send to Spotify in 24 hours.
        Imports and duplicate lookups slow down or wait to stay under it;
        recording new listens and opening pages are never held back. A higher
        budget makes imports faster, but Spotify is more likely to block the app
        for up to a day. It does not publish its limit. Default 4,500, minimum
        500.
      </Text>
    </Section>
  );
}

// "15 h 20 min", "3 min", "12 s"
const duration = (ms: number) => {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) {
    return `${Math.round(ms / 1000)} s`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) {
    return `${m} min`;
  }
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
};

const sourceLabel = (source: UsageSource) =>
  SOURCES.find((x) => x.source === source)?.label ?? source;

const sum = (counts: Partial<Record<string, number>>) =>
  Object.values(counts).reduce<number>((a, b) => a + (b ?? 0), 0);

// The most requested endpoint first. Last, without an endpoint, the requests
// the server sent before it counted endpoints.
function endpointCounts(counts: Record<string, number>, total: number) {
  const rows: { endpoint: string | null; count: number }[] = Object.entries(
    counts,
  )
    .map(([endpoint, count]) => ({ endpoint, count }))
    .sort((a, b) => b.count - a.count);
  const missing = total - sum(counts);
  return missing > 0 ? [...rows, { endpoint: null, count: missing }] : rows;
}

// In the zone the chart uses, so a limit and its bar show the same hour
const dateTimeIn = (timeZone: string) =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });

function limitTitle(limit: SpotifyLimitEvent, dateTime: Intl.DateTimeFormat) {
  const until = limit.until && dateTime.format(new Date(limit.until));
  if (limit.kind === "quota") {
    return `Quota used up, blocked until ${until}`;
  }
  if (limit.kind === "ban") {
    return `Blocked until ${until}`;
  }
  const times =
    limit.count === 1 ? "" : ` ${limit.count.toLocaleString()} times`;
  const gaveUp =
    limit.gaveUp === 0
      ? ", retried"
      : `, retries ran out ${limit.gaveUp === 1 ? "once" : `${limit.gaveUp.toLocaleString()} times`}`;
  return `Asked to slow down${times}${gaveUp}`;
}

// Spotify's Retry-After is in seconds, or a date
function retryAfterText(limit: SpotifyLimitEvent) {
  if (limit.retryAfter === null) {
    return "not sent";
  }
  const seconds = Number(limit.retryAfter);
  return Number.isNaN(seconds)
    ? limit.retryAfter
    : `${seconds.toLocaleString()} s (${duration(seconds * 1000)})`;
}

function LimitRow({
  limit,
  timeZone,
}: {
  limit: SpotifyLimitEvent;
  timeZone: string;
}) {
  const dateTime = dateTimeIn(timeZone);
  const at = new Date(limit.at);
  const lastAt = new Date(limit.lastAt);
  const time = dateTime.format(at);
  const span =
    lastAt.getTime() - at.getTime() >= 60_000
      ? ` – ${new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", timeZone }).format(lastAt)}`
      : "";
  const requests24h = limit.requests24h ?? {};
  const sources = SOURCES.filter(({ source }) => requests24h[source]);
  const endpoints = endpointCounts(limit.endpoints24h ?? {}, sum(requests24h));
  return (
    <details className={s.limit}>
      <summary className={s.limitHead}>
        <div>
          <Text element="div" size="normal" className={s.limitTitle}>
            {limitTitle(limit, dateTime)}
          </Text>
          <Text element="div" size="normal" greyed>
            {time}
            {span} · {sourceLabel(limit.source)} ·{" "}
            <code className={s.code}>{limit.endpoint}</code> ·{" "}
            {num(sum(requests24h))} requests in 24 h
            {limit.sinceBan !== null && (
              <> · {num(limit.sinceBan)} since the previous ban</>
            )}
          </Text>
        </div>
        <ExpandMore className={s.chevron} fontSize="small" />
      </summary>
      <dl className={s.limitBody}>
        {limit.until && (
          <>
            <dt>Blocked for</dt>
            <dd className="num">
              {duration(new Date(limit.until).getTime() - at.getTime())}
            </dd>
          </>
        )}
        <dt>Requests in the 24 hours before</dt>
        <dd>
          {sources.length === 0
            ? "None counted"
            : sources.map(({ source, label }, i) => (
                <span key={source}>
                  {i > 0 && " · "}
                  {label} {num(requests24h[source] ?? 0)}
                </span>
              ))}
        </dd>
        {sources.length > 0 && (
          <>
            <dt>Requests by endpoint</dt>
            <dd>
              {endpoints.map(({ endpoint, count }) => (
                <div key={endpoint ?? ""}>
                  {endpoint ? (
                    <code className={s.code}>{endpoint}</code>
                  ) : (
                    "Not recorded"
                  )}{" "}
                  {num(count)}
                </div>
              ))}
            </dd>
          </>
        )}
        <dt>Since the previous ban ended</dt>
        <dd>
          {limit.sinceBan === null
            ? "No earlier ban recorded"
            : num(limit.sinceBan)}
        </dd>
        <dt>Retry-After</dt>
        <dd className="num">{retryAfterText(limit)}</dd>
        <dt>Spotify's answer</dt>
        <dd>
          {limit.body ? <pre className={s.answer}>{limit.body}</pre> : "Empty"}
        </dd>
      </dl>
    </details>
  );
}

// What Spotify said each time it limited the server, to tell how far its
// limits reach
function RecentLimits({
  limits,
  timeZone,
}: {
  limits: SpotifyLimitEvent[];
  timeZone: string;
}) {
  return (
    <Section title="Recent rate limits" info="The last 50, kept for 13 weeks">
      {limits.length === 0 ? (
        <Text size="normal" greyed>
          No rate limits recorded.
        </Text>
      ) : (
        limits.map((limit) => (
          <LimitRow key={limit._id} limit={limit} timeZone={timeZone} />
        ))
      )}
      <Text element="p" size="normal" greyed className={s.note}>
        Short limits of the same endpoint within 5 minutes are one entry.
        Request counts go by whole hours, so they can include up to an hour more
        than the moment itself. Times are in {timeZone}.
      </Text>
    </Section>
  );
}

export default function SpotifyUsage() {
  const usage = useAPI(api.spotifyUsage);
  const [range, setRange] = useState<Range>("hours");
  const [split, setSplit] = useState("source");

  if (!usage) {
    return (
      <div className={s.loading}>
        <Skeleton height={56} />
        <Skeleton variant="rectangular" height={300} />
      </div>
    );
  }

  const data = points(usage, range);
  const ticks = new Map(data.map((p) => [p.key, p.x]));
  const busiest = data.reduce<Point | undefined>(
    (best, p) => (p.y > (best?.y ?? 0) ? p : best),
    undefined,
  );
  const sourcesTotal = sum(usage.sources7d);
  const splitRows =
    split === "source"
      ? SOURCES.map(({ source, label, title }) => ({
          label,
          title,
          count: usage.sources7d[source] ?? 0,
        }))
      : endpointCounts(usage.endpoints7d ?? {}, sourcesTotal).map(
          ({ endpoint, count }) => ({
            label: endpoint ?? "Not recorded",
            title: endpoint
              ? undefined
              : "Sent before the server counted endpoints",
            count,
          }),
        );
  // The stat cells cover completed hours; showing the current hour once on the
  // hour cell reconciles the strip with the live daily budget below.
  const thisHour = usage.hourly.at(-1)?.total ?? 0;
  const lastHourUsual = usualNote(usage.lastHour, "hour");
  const lastHourNote =
    thisHour > 0 ? (
      <>
        +{num(thisHour)} this hour
        {lastHourUsual && <> · {lastHourUsual}</>}
      </>
    ) : (
      lastHourUsual
    );
  const busiestName = { hours: "hour", days: "day", weeks: "week" }[range];

  return (
    <div>
      <Verdict usage={usage} />
      <StatStrip
        stats={[
          {
            label: "Last full hour",
            value: usage.lastHour.value.toLocaleString(),
            note: lastHourNote,
          },
          {
            label: "Last 24 full hours",
            value: usage.last24h.value.toLocaleString(),
            note: usualNote(usage.last24h, "day"),
          },
          {
            label: "Last 7 full days",
            value: usage.last7d.value.toLocaleString(),
            note: usualNote(usage.last7d, "week"),
          },
          {
            label: "Rate limits, 7 days",
            value: usage.limited7d.toLocaleString(),
            note: usage.lastLimitedAt
              ? `last one ${DateFormatter.toDayMonthYear(new Date(usage.lastLimitedAt))}`
              : "none counted",
          },
        ]}
      />
      <Budget usage={usage.budget} />
      <div className={clsx("ruled-columns", s.work)}>
        <Section
          title="Requests"
          tabs={RANGES}
          tab={range}
          onTab={(value) => setRange(value as Range)}>
          <div className={s.chart}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 14, right: 24 }}>
                <XAxis
                  dataKey="key"
                  tickFormatter={(key: string) => ticks.get(key) ?? key}
                  tickMargin={8}
                  minTickGap={16}
                />
                <YAxis width="auto" tickMargin={6} allowDecimals={false} />
                <RTooltip
                  wrapperStyle={{ zIndex: 10 }}
                  cursor={{ fill: "var(--line)" }}
                  content={
                    <ChartTooltip<Point[]>
                      title={(_, payload) => payload.label}
                      value={(payload) => (
                        <>
                          {num(payload.y)} requests
                          {payload.limited > 0 && (
                            <>, {num(payload.limited)} rate limited</>
                          )}
                        </>
                      )}
                    />
                  }
                />
                <Bar dataKey="y" fill="var(--tint)" isAnimationActive={false}>
                  <LabelList dataKey="limited" content={LimitMark} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <Text
            element="p"
            size="normal"
            greyed
            className={clsx(s.note, s.wide)}>
            {busiest && (
              <>
                Busiest {busiestName}: {busiest.label}, {num(busiest.y)}{" "}
                requests.{" "}
              </>
            )}
            A dot above a bar marks rate limits in it. Times are in{" "}
            {usage.timeZone}.
          </Text>
        </Section>
        <Section title="Last 7 days" tabs={SPLITS} tab={split} onTab={setSplit}>
          {sourcesTotal === 0 ? (
            <Text size="normal" greyed>
              No requests in the last 7 days.
            </Text>
          ) : (
            splitRows.map(({ label, title, count }) => (
              <ShareRow
                key={label}
                label={label}
                title={title}
                className={clsx(split === "endpoint" && s.endpointRow)}
                share={(count / sourcesTotal) * 100}
                right={
                  <Text size="normal" greyed className={clsx("num", s.count)}>
                    {count.toLocaleString()}
                  </Text>
                }
              />
            ))
          )}
          <Text element="p" size="normal" greyed className={s.note}>
            Spotify does not publish its limits. Its Personal tier quota is
            shared by all apps of the same Spotify developer account, and their
            requests are not counted here.
          </Text>
        </Section>
      </div>
      <RecentLimits limits={usage.limits} timeZone={usage.timeZone} />
    </div>
  );
}
