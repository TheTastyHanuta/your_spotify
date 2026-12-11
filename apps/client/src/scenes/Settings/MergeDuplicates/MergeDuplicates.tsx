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
  hasArtistMismatch,
  isGroupIncluded,
  MergeGroup,
  summarizeSelectedMerge,
} from "./selection";

import s from "./index.module.css";

// Groups shown before "Show all"
const SHOWN = 50;
// The lookups take a few seconds per song, a refresh now and then is enough
const REFRESH_MS = 30_000;

const num = (value: number) => (
  <span className="num">{value.toLocaleString()}</span>
);

// "Waiting, Spotify is blocking …", "12 of 300 songs checked", …
function lookupStatus({
  job,
  progress,
  perDay,
  importRunning,
}: IsrcMergeState) {
  const total = progress.checked + progress.remaining;
  // What the daily request budget lets through, so a wait for it is part of
  // the estimate
  // Counted from the end of a budget wait, the lookups send nothing before
  const start = Math.max(
    Date.now(),
    job?.budgetWait && job.rateLimitedUntil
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
  if (!job || job.stoppedReason === "not-started") {
    return "Not started";
  }
  if (job.stoppedReason === "reauth") {
    return "Stopped: the Spotify login of the admin who started it expired. Log in again, then restart";
  }
  if (job.stoppedReason === "user-missing") {
    return "Stopped: the admin who started it was deleted. Restart it";
  }
  if (progress.remaining === 0) {
    return <>All {num(total)} songs checked</>;
  }
  if (job.stoppedReason === "paused") {
    return (
      <>
        Paused, {num(progress.checked)} of {num(total)} songs checked
      </>
    );
  }
  if (
    job.budgetWait &&
    job.rateLimitedUntil &&
    new Date(job.rateLimitedUntil) > new Date()
  ) {
    return (
      <>
        Waiting for the daily request budget, continues around{" "}
        {DateFormatter.toDateTime(new Date(job.rateLimitedUntil))}
        {estimate}
      </>
    );
  }
  if (job.rateLimitedUntil && new Date(job.rateLimitedUntil) > new Date()) {
    return (
      <>
        Waiting, Spotify is blocking requests until{" "}
        {DateFormatter.toDateTime(new Date(job.rateLimitedUntil))}
      </>
    );
  }
  if (importRunning) {
    return "Waiting for an import to finish";
  }
  return (
    <>
      {num(progress.checked)} of {num(total)} songs checked
      {estimate ?? ", no room left in the daily request budget"}
    </>
  );
}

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
  const active = Boolean(
    state?.job &&
    (state.job.applying ||
      (!state.job.stoppedReason && state.progress.remaining > 0)),
  );

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  useEffect(() => {
    if (!active) {
      return;
    }
    const interval = setInterval(() => {
      load().catch(console.error);
    }, REFRESH_MS);
    return () => clearInterval(interval);
  }, [active, load]);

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
    if (!state) {
      return;
    }
    const { approvedGroups } = summarizeSelectedMerge(
      state.plan.groups,
      overrides,
    );
    setSending(true);
    try {
      await api.applyIsrcMerge(approvedGroups);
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
  const canStart = !job || Boolean(job.stoppedReason);
  // Also while Spotify blocks requests, so the lookup does not go on after it
  const canPause = Boolean(job && !job.stoppedReason && progress.remaining > 0);
  // A merge creates the job without starting the lookup
  const started = Boolean(job && job.stoppedReason !== "not-started");
  let startLabel = "Start";
  if (job?.stoppedReason === "paused") {
    startLabel = "Resume";
  } else if (started) {
    startLabel = "Restart";
  }
  const hasWork = plan.groups.length > 0 || plan.isrcsToStore > 0;
  const selection = summarizeSelectedMerge(plan.groups, overrides);
  const canApply = selection.groupCount > 0 || plan.isrcsToStore > 0;
  const groups = showAll ? plan.groups : plan.groups.slice(0, SHOWN);

  let applyLine: ReactNode = null;
  if (job?.applying) {
    applyLine = "Merging…";
  } else if (job?.lastApply) {
    applyLine = (
      <>
        Last merge {DateFormatter.toDateTime(new Date(job.lastApply.at))}:{" "}
        {num(job.lastApply.tracksMerged)} versions merged,{" "}
        {num(job.lastApply.listensRepointed)} listens moved
      </>
    );
  }

  return (
    <Section title="Merge duplicate songs">
      <Text element="p" size="normal" className={s.intro}>
        Spotify gives a song a separate id on every release it appears on, like
        the album, a single or a compilation, so the stats can count one song
        several times. The server asks Spotify for each older song&apos;s ISRC,
        the code of the recording itself, in the background, spread over the day
        within the daily request budget. An import of Spotify account data also
        looks up the songs that aren&apos;t stored yet, so some songs can show
        up as found before the lookup was started. Merging then joins the
        versions of a recording into the one with the most listens, for every
        user on this server. Album stats keep the album each listen was played
        from.
      </Text>

      <SettingLine
        left="Lookup on Spotify"
        right={
          <span className={s.status}>
            {lookupStatus(state)}
            {canStart && (
              <Button onClick={() => void control(false)} disabled={sending}>
                {startLabel}
              </Button>
            )}
            {canPause && (
              <Button onClick={() => void control(true)} disabled={sending}>
                Pause
              </Button>
            )}
          </span>
        }
      />
      {progress.checked > 0 && (
        <SettingLine
          left="Found"
          right={
            <>
              {num(progress.found)} with an ISRC, {num(progress.none)} without
            </>
          }
        />
      )}

      <h3 className={s.title}>Preview</h3>
      {!hasWork && (
        <Text element="p" size="normal" className={s.none}>
          {started
            ? `No duplicate songs found${progress.remaining > 0 ? " so far" : ""}.`
            : "Start the lookup to find duplicate songs."}
        </Text>
      )}
      {hasWork && (
        <>
          <SettingLine
            left="Songs to merge"
            right={
              selection.skippedCount > 0 ? (
                <>
                  {num(selection.groupCount)} ({num(selection.skippedCount)}{" "}
                  skipped)
                </>
              ) : (
                num(selection.groupCount)
              )
            }
          />
          <SettingLine
            left="Versions merged"
            right={num(selection.tracksToMerge)}
          />
          <SettingLine
            left="Listens moved"
            right={num(selection.listensToRepoint)}
          />
          <SettingLine
            left={applyLine ?? "Apply the preview"}
            right={
              <Button
                variant="contained"
                onClick={() => setConfirming(true)}
                disabled={job?.applying || sending || !canApply}>
                Merge
              </Button>
            }
          />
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
      {!hasWork && applyLine && <SettingLine left="Merge" right={applyLine} />}

      <Dialog
        title={
          selection.groupCount > 0
            ? `Merge ${selection.groupCount.toLocaleString()} ${selection.groupCount === 1 ? "song" : "songs"}?`
            : "Store the ISRCs?"
        }
        open={confirming}
        onClose={() => !sending && setConfirming(false)}>
        <Text element="p" size="normal" className={s.dialogText}>
          {selection.groupCount > 0 && (
            <>
              {num(selection.tracksToMerge)}{" "}
              {selection.tracksToMerge === 1 ? "version is" : "versions are"}{" "}
              merged into the version with the most listens, and{" "}
              {num(selection.listensToRepoint)}{" "}
              {selection.listensToRepoint === 1
                ? "listen moves"
                : "listens move"}{" "}
              with them.{" "}
            </>
          )}
          {selection.skippedCount > 0 && (
            <>
              {num(selection.skippedCount)} skipped{" "}
              {selection.skippedCount === 1 ? "group" : "groups"} will not be
              merged.{" "}
            </>
          )}
          {plan.isrcsToStore > 0 && (
            <>
              The ISRCs found for {num(plan.isrcsToStore)} other{" "}
              {plan.isrcsToStore === 1 ? "song are" : "songs are"} stored, so
              new listens of their other versions count for them.{" "}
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
            Merge
          </LoadingButton>
        </div>
      </Dialog>
    </Section>
  );
}
