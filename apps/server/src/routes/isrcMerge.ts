import { Router } from "express";
import { z } from "zod";

import {
  applyMergePlan,
  buildMergePlan,
  claimIsrcMergeApply,
  getIsrcMergeJob,
  getLookupProgress,
  pauseIsrcMergeJob,
  startIsrcMergeJob,
  updateIsrcMergeJob,
} from "../database/queries/isrcMerge";
import { getBudgetUsage } from "../database/queries/spotifyUsage";
import { banFactorOf, slowdownMsOf } from "../tools/apis/spotifyApi";
import { DAY_MS } from "../tools/date";
import { isAnyImportRunning } from "../tools/importers/importer";
import { logger } from "../tools/logger";
import { admin, logged, validate } from "../tools/middleware";
import { backgroundShare } from "../tools/spotifyUsage/summary";
import { LoggedRequest } from "../tools/types";

// Merging tracks by ISRC changes the stats of every user, so admins only
export const router = Router();

router.get("/", logged, admin, async (_req, res) => {
  const [job, progress, plan, usage] = await Promise.all([
    getIsrcMergeJob(),
    getLookupProgress(),
    buildMergePlan(),
    getBudgetUsage(),
  ]);
  // The share of the budget background jobs spread over the day, fewer after
  // bans slowed the lookups down, for an estimate of when they finish
  const slowdownMs = slowdownMsOf(job ?? {});
  const perDay = Math.max(
    0,
    Math.round(
      Math.min(
        backgroundShare(usage) / banFactorOf(slowdownMs),
        slowdownMs > 0 ? DAY_MS / slowdownMs : Infinity,
      ),
    ),
  );
  res.status(200).send({
    job: job
      ? {
          rateLimitedUntil: job.rateLimitedUntil,
          budgetWait: job.budgetWait,
          stoppedReason: job.stoppedReason,
          applying: job.applying,
          lastApply: job.lastApply,
        }
      : null,
    progress,
    perDay,
    plan,
    // The lookups wait while an import runs
    importRunning: isAnyImportRunning(),
  });
});

router.post("/start", logged, admin, async (req, res) => {
  const { user } = req as LoggedRequest;
  await startIsrcMergeJob(user._id);
  res.status(204).end();
});

// Stays paused, also after a ban or a restart, until an admin starts it again
router.post("/pause", logged, admin, async (_req, res) => {
  await pauseIsrcMergeJob();
  res.status(204).end();
});

const applySchema = z.object({
  groups: z
    .array(
      z.object({
        isrc: z.string().min(1).max(32),
        trackIds: z.array(z.string().min(1).max(64)).min(2).max(200),
      }),
    )
    .max(20000)
    .optional(),
});

// Can take minutes on a large history, so it answers at once and the client
// follows the applying flag
router.post("/apply", logged, admin, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { groups } = validate(req.body ?? {}, applySchema);
  const job = await claimIsrcMergeApply(user._id);
  if (!job) {
    res.status(409).end();
    return;
  }
  res.status(202).end();
  try {
    const result = await applyMergePlan(groups);
    // Storing ISRCs alone keeps the last real merge on show
    await updateIsrcMergeJob({
      $set: {
        applying: false,
        ...(result.tracksMerged > 0 && {
          lastApply: { at: new Date(), ...result },
        }),
      },
    });
    logger.info(
      `[isrc] merged ${result.tracksMerged} tracks, re-pointed ${result.listensRepointed} listens`,
    );
  } catch (e) {
    logger.error("[isrc] applying the merge failed", e);
    await updateIsrcMergeJob({ $set: { applying: false } }).catch(logger.error);
  }
});
