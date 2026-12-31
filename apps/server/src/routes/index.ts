import { randomUUID } from "crypto";

import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";

import {
  changeSetting,
  getAllAdmins,
  getAllUsers,
  getUserFromField,
  setUserAdmin,
  setUserPublicToken,
  storeInUser,
} from "../database";
import { playedChristmasMusic } from "../database/queries/story";
import { GithubAPI } from "../tools/apis/githubApi";
import { spotifyHttpClientFactory } from "../tools/apis/queuedHttpClient.providers";
import { getWithDefault } from "../tools/env";
import { guestUserOf } from "../tools/guestUser";
import {
  admin,
  isLoggedOrGuest,
  logged,
  optionalLoggedOrGuest,
  validate,
} from "../tools/middleware";
import { LoggedRequest, OptionalLoggedRequest } from "../tools/types";
import { deleteUser } from "../tools/user";
import { Version } from "../tools/version";
import { objectId, timezone, toBoolean, toNumber } from "../tools/zod";

export const router = Router();

router.get("/", (_, res) => {
  res.status(200).send("Hello !");
});

router.post("/logout", async (_, res) => {
  res.clearCookie("token");
  res.status(200).end();
});

const settingsSchema = z.object({
  historyLine: z.string().transform(toBoolean).optional(),
  preferredStatsPeriod: z.enum(["day", "week", "month", "year"]).optional(),
  nbElements: z.preprocess(
    toNumber,
    z.number().min(5).max(50).default(10).optional(),
  ),
  metricUsed: z.enum(["number", "duration"]).optional(),
  darkMode: z.enum(["follow", "dark", "light"]).optional(),
  atmosphere: z.enum(["off", "auto", "snow"]).optional(),
  timezone: timezone
    .nullable()
    .transform((e) => e ?? undefined)
    .optional(),
  dateFormat: z
    .string()
    .nullable()
    .transform((e) => e ?? undefined)
    .optional(),
  weekStartsOn: z
    .preprocess(toNumber, z.number().int().min(0).max(6))
    .optional(),
});

router.post("/settings", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const payload = validate(req.body, settingsSchema);

  await changeSetting("_id", user._id, payload);
  res.status(200).end();
});

router.get("/me", optionalLoggedOrGuest, async (req, res) => {
  const { user } = req as OptionalLoggedRequest;
  if (user) {
    // Share-link guests only see the owner's stats
    const { isGuest } = req as LoggedRequest;
    res
      .status(200)
      .send({
        status: true,
        user: isGuest ? guestUserOf(user) : user,
        spotifyBlock: isGuest ? null : spotifyHttpClientFactory.rateLimit,
        christmasMusic: await playedChristmasMusic(user),
      });
    return;
  }
  res.status(200).send({ status: false });
});

router.post("/generate-public-token", logged, async (req, res) => {
  const { user } = req as LoggedRequest;

  const token = randomUUID();
  await setUserPublicToken(user._id.toString(), token);
  res.status(200).send(token);
});

router.post("/delete-public-token", logged, async (req, res) => {
  const { user } = req as LoggedRequest;

  await setUserPublicToken(user._id.toString(), null);
  res.status(200).end();
});

// Share-link guests only see the account that was shared with them. The
// client still needs that one entry: pages wait for the accounts list, and
// "All time" starts at its firstListenedAt.
router.get("/accounts", isLoggedOrGuest, async (req, res) => {
  const { user, isGuest } = req as LoggedRequest;
  const users = isGuest ? [user] : await getAllUsers(false);
  res
    .status(200)
    .send(
      users.map((account) => ({
        id: account._id.toString(),
        username: account.username,
        admin: isGuest ? undefined : account.admin,
        firstListenedAt: account.firstListenedAt,
      })),
    );
});

const setAdmin = z.object({ id: objectId });

const setAdminBody = z.object({ status: z.preprocess(toBoolean, z.boolean()) });

router.put("/admin/:id", logged, admin, async (req, res) => {
  const { id } = validate(req.params, setAdmin);
  const { status } = validate(req.body, setAdminBody);

  const users = await getAllAdmins();
  if (users.length <= 1 && status === false) {
    res.status(400).send({ code: "CANNOT_HAVE_ZERO_ADMIN" });
    return;
  }
  await setUserAdmin(id, status);
  res.status(204).end();
});

const deleteAccount = z.object({ id: objectId });

router.delete("/account/:id", logged, admin, async (req, res) => {
  const { id } = validate(req.params, deleteAccount);

  const user = await getUserFromField("_id", new Types.ObjectId(id), false);
  if (!user) {
    res.status(404).end();
    return;
  }
  await deleteUser(id);
  res.status(204).end();
});

const rename = z.object({ newName: z.string().max(64).min(2) });

router.put("/rename", logged, async (req, res) => {
  const { user } = req as LoggedRequest;
  const { newName } = validate(req.body, rename);

  await storeInUser("_id", user._id, { username: newName });
  res.status(204).end();
});

router.get("/version", async (_, res) => {
  if (getWithDefault("NODE_ENV", "development") === "development") {
    res.status(200).send({ update: false, version: "0.1.2" });
    return;
  }
  const thisOne = Version.thisOne();
  const githubVersion = await GithubAPI.lastVersion();
  if (!githubVersion) {
    res.status(200).send({ update: false, version: thisOne.toString() });
    return;
  }
  if (githubVersion.isNewerThan(thisOne)) {
    res.status(200).send({ update: true, version: thisOne.toString() });
    return;
  }
  res.status(200).send({ update: false, version: thisOne.toString() });
});
