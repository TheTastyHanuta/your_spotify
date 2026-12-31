import { IsrcMergeState } from "../../../services/apis/api";

type LookupState = Pick<IsrcMergeState, "job" | "progress" | "importRunning">;

export type LookupPhase =
  | "not-started"
  | "reauth"
  | "user-missing"
  | "no-isrcs"
  | "paused"
  // On with nothing left, it checks for new songs now and then
  | "idle"
  | "budget-wait"
  | "rate-limited"
  | "import"
  | "running";

// Where the ISRC lookup is, a stop first, then why it waits
export function lookupPhase(
  { job, progress, importRunning }: LookupState,
  now: number,
): LookupPhase {
  if (!job || job.stoppedReason === "not-started") {
    return "not-started";
  }
  if (job.stoppedReason) {
    return job.stoppedReason;
  }
  if (progress.remaining === 0) {
    return "idle";
  }
  if (job.rateLimitedUntil && new Date(job.rateLimitedUntil).getTime() > now) {
    return job.budgetWait ? "budget-wait" : "rate-limited";
  }
  return importRunning ? "import" : "running";
}

// The lookup's one button: it starts a stopped lookup and pauses one that is
// on, also while it waits or has nothing left
export function lookupControl(phase: LookupPhase) {
  switch (phase) {
    case "not-started":
      return { label: "Start", pause: false };
    case "paused":
      return { label: "Resume", pause: false };
    case "reauth":
    case "user-missing":
    case "no-isrcs":
      return { label: "Restart", pause: false };
    default:
      return { label: "Pause", pause: true };
  }
}

export type DuplicatesStatus =
  | "groups"
  | "store"
  | "none"
  | "none-so-far"
  | "start";

// What the Duplicates line says. With nothing left to look up every song has
// its ISRC, so there is nothing to find by starting the lookup.
export function duplicatesStatus({
  job,
  progress,
  plan,
}: Pick<IsrcMergeState, "job" | "progress" | "plan">): DuplicatesStatus {
  if (plan.groups.length > 0) {
    return "groups";
  }
  if (plan.isrcsToStore > 0) {
    return "store";
  }
  if (progress.remaining === 0) {
    return "none";
  }
  const started = Boolean(job && job.stoppedReason !== "not-started");
  return started || progress.checked > 0 ? "none-so-far" : "start";
}
