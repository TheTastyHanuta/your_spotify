import { ExpandMore } from "@mui/icons-material";
import { Button, Checkbox } from "@mui/material";
import clsx from "clsx";
import { ReactNode, useCallback, useEffect, useState } from "react";

import Dialog from "../../../components/Dialog";
import ItemRow from "../../../components/ItemRow";
import Loader from "../../../components/Loader";
import LoadingButton from "../../../components/LoadingButton";
import Section from "../../../components/Section";
import Text from "../../../components/Text";
import { api, IsrcMergeState } from "../../../services/apis/api";
import { DateFormatter } from "../../../services/date";
import { alertMessage } from "../../../services/redux/modules/message/reducer";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";
import {
  duplicatesStatus,
  LookupPhase,
  lookupControl,
  lookupPhase,
} from "./lookup";
import {
  hasArtistMismatch,
  isGroupIncluded,
  MergeGroup,
  summarizeSelectedMerge,
} from "./selection";

import s from "./index.module.css";

type PendingMerge = ReturnType<typeof summarizeSelectedMerge> & {
  isrcsToStore: number;
};

// Merging needs a selected group; without one only the found ISRCs are
// stored, and with neither the button is disabled and stays "Merge"
const applyLabel = ({
  groupCount,
  isrcsToStore,
}: {
  groupCount: number;
  isrcsToStore: number;
}) => (groupCount === 0 && isrcsToStore > 0 ? "Store ISRCs" : "Merge");

// Groups shown before "Show all"
const SHOWN = 50;
// The lookups take a few seconds per song, a refresh now and then is enough
const REFRESH_MS = 30_000;
// While the lookup is on with nothing left, it only checks for new songs
const IDLE_REFRESH_MS = 5 * 60_000;

const num = (value: number) => (
  <span className="num">{value.toLocaleString()}</span>
);

// "Waiting, Spotify is blocking …", "12 songs left to look up", …
function lookupStatus(
  phase: LookupPhase,
  { job, progress, perDay }: IsrcMergeState,
) {
  const left = (
    <>
      {num(progress.remaining)} {progress.remaining === 1 ? "song" : "songs"}{" "}
      left to look up
    </>
  );
  const until = job?.rateLimitedUntil
    ? DateFormatter.toDateTime(new Date(job.rateLimitedUntil))
    : null;
  // What the daily request budget lets through, so a wait for it is part of
  // the estimate
  // Counted from the end of a budget wait, the lookups send nothing before
  const start = Math.max(
    Date.now(),
    phase === "budget-wait" && job?.rateLimitedUntil
      ? new Date(job.rateLimitedUntil).getTime()
      : 0,
  );
  const estimate =
    perDay > 0 ? (
      <>
        , about {num(perDay)} a day, done around{" "}
        {DateFormatter.toDayMonthYear(
          new Date(start + (progress.remaining / perDay) * 86_400_000),
        )}
      </>
    ) : null;
  switch (phase) {
    case "not-started":
      return "Not started";
    case "reauth":
      return "Stopped: the Spotify login of the admin who started it expired. Log in again, then restart";
    case "user-missing":
      return "Stopped: the admin who started it was deleted. Restart it";
    case "no-isrcs":
      return "Stopped: Spotify's answers contain no ISRCs at the moment. Restart it later to try again";
    case "paused":
      return progress.remaining === 0 ? (
        "Paused, nothing left to look up"
      ) : (
        <>Paused, {left}</>
      );
    case "idle":
      return (
        <>
          Nothing left to look up
          {/* The loop checks again every 10 minutes when idle (IDLE_MS) */}
          <span className={s.statusNote}>
            Checks for new songs about every 10 minutes
          </span>
        </>
      );
    case "budget-wait":
      return (
        <>
          Waiting for the daily request budget, continues around {until}
          {estimate}
        </>
      );
    case "rate-limited":
      return <>Waiting, Spotify is blocking requests until {until}</>;
    case "import":
      return "Waiting for an import to finish";
    case "running":
      return (
        <>
          {left}
          {estimate ?? ", no room left in the daily request budget"}
        </>
      );
  }
}

// Read by screen readers when it changes
const PHASE_NAMES: Record<LookupPhase, string> = {
  "not-started": "Lookup not running",
  reauth: "Lookup stopped",
  "user-missing": "Lookup stopped",
  "no-isrcs": "Lookup stopped",
  paused: "Lookup paused",
  idle: "Nothing left to look up",
  "budget-wait": "Lookup waiting",
  "rate-limited": "Lookup waiting",
  import: "Lookup waiting",
  running: "Lookup running",
};

function GroupRow({
  group,
  included,
  onToggle,
}: {
  group: MergeGroup;
  included: boolean;
  onToggle: (group: MergeGroup) => void;
}) {
  const { isrc, primary, secondaries } = group;
  const moved = secondaries.reduce((sum, track) => sum + track.plays, 0);
  const mismatch = hasArtistMismatch(group);

  return (
    <div className={s.groupRow}>
      <Checkbox
        size="small"
        className={s.checkbox}
        checked={included}
        onChange={() => onToggle(group)}
        slotProps={{
          input: { "aria-label": `Include ${primary.name} in merge` },
        }}
      />
      <details className={s.group}>
        <summary className={s.head}>
          <ItemRow
            image={primary.albumImages}
            title={
              <div className={s.titleRow}>
                <Text
                  element="span"
                  size="normal"
                  className={clsx(s.line, !included && s.skippedText)}>
                  {primary.name}
                </Text>
                {mismatch && (
                  <span className={s.mismatchBadge}>
                    Different artist — check ISRC
                  </span>
                )}
              </div>
            }
            subtitle={
              <Text
                size="normal"
                greyed
                className={clsx(s.line, !included && s.skippedText)}>
                {primary.artist} · ISRC <span className="num">{isrc}</span>
              </Text>
            }
            right={
              <span className={s.moved}>
                {!included && <span className={s.skippedTag}>Skipped</span>}
                <span className={clsx(!included && s.skippedText)}>
                  {num(moved)}
                </span>
                <ExpandMore className={s.chevron} fontSize="small" />
              </span>
            }
          />
        </summary>
        <div className={s.body}>
          {[primary, ...secondaries].map((track) => {
            const differentArtist = track.artist !== primary.artist;
            return (
              <ItemRow
                key={track.id}
                image={track.albumImages}
                title={
                  <Text element="div" size="normal" className={s.line}>
                    {track.name}
                  </Text>
                }
                subtitle={
                  <Text size="normal" greyed className={s.line}>
                    {[
                      track === primary
                        ? "Kept"
                        : included
                          ? "Merged"
                          : "Skipped",
                      track.album && `on ${track.album}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    {differentArtist && (
                      <>
                        {" · "}
                        <span className={s.mismatchNote}>
                          {track.artist} (different artist)
                        </span>
                      </>
                    )}
                  </Text>
                }
                right={
                  <>
                    {num(track.plays)}{" "}
                    {track.plays === 1 ? "listen" : "listens"}
                  </>
                }
              />
            );
          })}
        </div>
      </details>
    </div>
  );
}

// Spotify gives one recording several ids (album, single, compilation). The
// server looks up their ISRCs in the background; this shows how far it got,
// which songs it would merge, and merges them on request.
export default function MergeDuplicates() {
  const dispatch = useAppDispatch();
  const [state, setState] = useState<IsrcMergeState | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // What the dialog confirms, taken when it opens, so a refresh meanwhile
  // can't add groups the admin did not see
  const [pending, setPending] = useState<PendingMerge | null>(null);
  const [sending, setSending] = useState(false);
  // Only manual choices are stored; everything else follows !hasArtistMismatch
  // live across 30s refreshes so newly discovered mismatches are auto-skipped.
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    try {
      const { data } = await api.isrcMerge();
      setState(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const toggleGroup = useCallback((group: MergeGroup) => {
    setOverrides((prev) => ({
      ...prev,
      [group.isrc]: !isGroupIncluded(group, prev),
    }));
  }, []);

  // A merge runs on its own, also after the lookup stopped
  const lookupOn = Boolean(state?.job && !state.job.stoppedReason);
  const busy = Boolean(
    state?.job?.applying || (lookupOn && (state?.progress.remaining ?? 0) > 0),
  );
  let refreshMs: number | null = null;
  if (busy) {
    refreshMs = REFRESH_MS;
  } else if (lookupOn) {
    refreshMs = IDLE_REFRESH_MS;
  }

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  useEffect(() => {
    if (refreshMs === null) {
      return;
    }
    const interval = setInterval(() => {
      load().catch(console.error);
    }, refreshMs);
    return () => clearInterval(interval);
  }, [refreshMs, load]);

  const control = async (pause: boolean) => {
    setSending(true);
    try {
      await (pause ? api.pauseIsrcMerge() : api.startIsrcMerge());
    } catch (e) {
      console.error(e);
      dispatch(
        alertMessage({
          level: "error",
          message: `Could not ${pause ? "pause" : "start"} the lookup`,
        }),
      );
    }
    setSending(false);
    await load();
  };

  const apply = async () => {
    if (!pending) {
      return;
    }
    setSending(true);
    try {
      await api.applyIsrcMerge(pending.approvedGroups);
      setConfirming(false);
    } catch (e: any) {
      console.error(e);
      dispatch(
        alertMessage({
          level: "error",
          message:
            e?.response?.status === 409
              ? "A merge is already running"
              : "Could not start the merge",
        }),
      );
    }
    setSending(false);
    await load();
  };

  if (!state) {
    return (
      <Section title="Merge duplicate songs">
        <Loader />
      </Section>
    );
  }

  const { job, progress, plan } = state;
  const phase = lookupPhase(state, Date.now());
  const button = lookupControl(phase);
  const hasWork = plan.groups.length > 0 || plan.isrcsToStore > 0;
  const selection = summarizeSelectedMerge(plan.groups, overrides);
  const canApply = selection.groupCount > 0 || plan.isrcsToStore > 0;
  const groups = showAll ? plan.groups : plan.groups.slice(0, SHOWN);

  const duplicates: Record<ReturnType<typeof duplicatesStatus>, ReactNode> = {
    groups: (
      <>
        {num(plan.groups.length)} {plan.groups.length === 1 ? "song" : "songs"},
        review below
      </>
    ),
    store: "None, found ISRCs not stored yet",
    none: "None found",
    "none-so-far": "None found so far",
    start: "Start the lookup to find them",
  };

  let lastMerge: ReactNode = null;
  if (job?.applying) {
    lastMerge = "Merging…";
  } else if (job?.lastApply) {
    lastMerge = (
      <>
        {DateFormatter.toDateTime(new Date(job.lastApply.at))}:{" "}
        {num(job.lastApply.tracksMerged)} versions merged,{" "}
        {num(job.lastApply.listensRepointed)} listens moved
      </>
    );
  }

  return (
    <Section title="Merge duplicate songs">
      <span className={s.srOnly} role="status">
        {job?.applying ? "Merging" : PHASE_NAMES[phase]}
      </span>
      <div className={s.top}>
        <div className={s.lines}>
          <SettingLine
            left="Songs"
            right={
              <>
                {num(progress.songsWithIsrc)} of {num(progress.songs)} with an
                ISRC
              </>
            }
          />
          <SettingLine
            left="Lookup on Spotify"
            right={
              <span className={s.status}>
                <span>{lookupStatus(phase, state)}</span>
                <Button
                  aria-label={`${button.label} the ISRC lookup`}
                  onClick={() => void control(button.pause)}
                  disabled={sending}>
                  {button.label}
                </Button>
              </span>
            }
          />
          {progress.checked > 0 && (
            <SettingLine
              left="Looked up"
              right={
                <>
                  {num(progress.found)} with an ISRC, {num(progress.none)}{" "}
                  without
                </>
              }
            />
          )}
          <SettingLine
            left="Duplicates"
            right={duplicates[duplicatesStatus(state)]}
          />
          {lastMerge && <SettingLine left="Last merge" right={lastMerge} />}
        </div>
        <div className={s.about}>
          <Text element="p" size="normal" greyed>
            Spotify gives a song a new id on every release it appears on (the
            album, a single, a compilation), so the stats can count one song
            several times.
          </Text>
          <Text element="p" size="normal" greyed>
            The server looks up the ISRC, the code of the recording itself, of
            older songs stored without one, in the background and within the
            daily request budget; imports of Spotify account data look up new
            songs too. Merging joins the versions of a recording into the one
            with the most listens, for every user on this server. Album stats
            keep the album each listen was played from.
          </Text>
        </div>
      </div>

      {hasWork && (
        <div className={s.review}>
          <div className={s.reviewHead}>
            <h3 className={s.title}>
              {plan.groups.length > 0 ? "Ready to merge" : "Ready to store"}
            </h3>
            <Text size="normal" greyed>
              {selection.groupCount > 0 ? (
                <>
                  {num(selection.groupCount)}{" "}
                  {selection.groupCount === 1 ? "song" : "songs"} ·{" "}
                  {num(selection.tracksToMerge)}{" "}
                  {selection.tracksToMerge === 1 ? "version" : "versions"} ·{" "}
                  {num(selection.listensToRepoint)}{" "}
                  {selection.listensToRepoint === 1 ? "listen" : "listens"} move
                </>
              ) : (
                plan.groups.length > 0 && "No song selected"
              )}
              {/* Without a merge, storing them is what the button does */}
              {selection.groupCount === 0 && plan.isrcsToStore > 0 && (
                <>
                  {plan.groups.length > 0 && " · "}ISRCs of{" "}
                  {num(plan.isrcsToStore)}{" "}
                  {plan.isrcsToStore === 1 ? "song" : "songs"} to store
                </>
              )}
              {selection.skippedCount > 0 && (
                <> · {num(selection.skippedCount)} skipped</>
              )}
            </Text>
            <Button
              variant="contained"
              className={s.apply}
              onClick={() => {
                setPending({ ...selection, isrcsToStore: plan.isrcsToStore });
                setConfirming(true);
              }}
              disabled={job?.applying || sending || !canApply}>
              {applyLabel({
                groupCount: selection.groupCount,
                isrcsToStore: plan.isrcsToStore,
              })}
            </Button>
          </div>
          {plan.groups.length > 0 && (
            <>
              <div className={s.header}>
                <span>Song</span>
                <span>Listens that move</span>
              </div>
              <div>
                {groups.map((group) => (
                  <GroupRow
                    key={group.isrc}
                    group={group}
                    included={isGroupIncluded(group, overrides)}
                    onToggle={toggleGroup}
                  />
                ))}
              </div>
              {!showAll && plan.groups.length > SHOWN && (
                <Button onClick={() => setShowAll(true)} className={s.more}>
                  Show all {plan.groups.length.toLocaleString()}
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {pending && (
        <Dialog
          title={
            pending.groupCount > 0
              ? `Merge ${pending.groupCount.toLocaleString()} ${pending.groupCount === 1 ? "song" : "songs"}?`
              : "Store the ISRCs?"
          }
          open={confirming}
          onClose={() => !sending && setConfirming(false)}>
          <Text element="p" size="normal" className={s.dialogText}>
            {pending.groupCount > 0 && (
              <>
                {num(pending.tracksToMerge)}{" "}
                {pending.tracksToMerge === 1 ? "version is" : "versions are"}{" "}
                merged into the version with the most listens, and{" "}
                {num(pending.listensToRepoint)}{" "}
                {pending.listensToRepoint === 1
                  ? "listen moves"
                  : "listens move"}{" "}
                with them.{" "}
              </>
            )}
            {pending.skippedCount > 0 && (
              <>
                {num(pending.skippedCount)} skipped{" "}
                {pending.skippedCount === 1 ? "group" : "groups"} will not be
                merged.{" "}
              </>
            )}
            {pending.isrcsToStore > 0 && (
              <>
                The ISRCs found for {num(pending.isrcsToStore)}{" "}
                {pending.groupCount > 0 && "other "}
                {pending.isrcsToStore === 1 ? "song are" : "songs are"} stored,
                so new listens of their other versions count for them.{" "}
              </>
            )}
            This changes the stats of every user on this server and can only be
            undone from a database backup.
          </Text>
          <div className={s.dialogButton}>
            <Button onClick={() => setConfirming(false)} disabled={sending}>
              Cancel
            </Button>
            <LoadingButton
              loading={sending}
              onClick={() => void apply()}
              variant="contained">
              {applyLabel(pending)}
            </LoadingButton>
          </div>
        </Dialog>
      )}
    </Section>
  );
}
