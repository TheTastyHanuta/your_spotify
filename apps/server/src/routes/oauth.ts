import { Router } from "express";
import { z } from "zod";

import {
  createUser,
  getUserCount,
  getUserOfSpotifyAccount,
  storeInUser,
} from "../database";
import { getPrivateData } from "../database/queries/privateData";
import { RateLimitedError } from "../tools/apis/queueHttpClient";
import { SpotifyMe } from "../tools/apis/spotifyApi";
import { get } from "../tools/env";
import { SpotifyReauthRequiredError } from "../tools/errors/Spotify";
import { logger } from "../tools/logger";
import {
  logged,
  storeSessionCookie,
  needsSecureCookies,
  validate,
  withGlobalPreferences,
  withHttpClient,
} from "../tools/middleware";
import { spotifyProvider } from "../tools/oauth/Provider";
import { GlobalPreferencesRequest, SpotifyRequest } from "../tools/types";

export const router = Router();

const OAUTH_COOKIE_NAME = "oauth";
const spotifyCallbackOAuthCookie = z.object({ state: z.string() });
type OAuthCookie = z.infer<typeof spotifyCallbackOAuthCookie>;

router.get("/spotify", async (req, res) => {
  const isOffline = get("OFFLINE_DEV_ID");
  if (isOffline) {
    const privateData = await getPrivateData();
    if (!privateData?.jwtPrivateKey) {
      throw new Error("No private data found, cannot sign JWT");
    }
    storeSessionCookie(req, res, isOffline, privateData.jwtPrivateKey);
    res.status(204).end();
    return;
  }
  const { url, state } = await spotifyProvider.getRedirect();
  const oauthCookie: OAuthCookie = { state };

  res.cookie(OAUTH_COOKIE_NAME, oauthCookie, {
    sameSite: "lax",
    httpOnly: true,
    secure: needsSecureCookies(req),
  });

  res.redirect(url);
});

const spotifyCallback = z.object({ code: z.string(), state: z.string() });

router.get("/spotify/callback", withGlobalPreferences, async (req, res) => {
  const { query, globalPreferences } = req as GlobalPreferencesRequest;
  const { code, state } = validate(query, spotifyCallback);
  // A failed login lands on the login page with the reason, which also keeps
  // "Remember me" from sending the browser straight back to Spotify in a loop.
  let redirectTo = get("CLIENT_ENDPOINT");
  // Before any redirect: afterwards the headers are sent and this throws
  res.clearCookie(OAUTH_COOKIE_NAME);

  try {
    const cookie = spotifyCallbackOAuthCookie.parse(
      req.cookies[OAUTH_COOKIE_NAME],
    );

    if (state !== cookie.state) {
      throw new Error("State does not match");
    }

    const infos = await spotifyProvider.exchangeCode(code, cookie.state);

    const client = spotifyProvider.getHttpClient(infos.accessToken);
    const { data: spotifyMe } = await client.get<SpotifyMe>("/me", {
      priority: "high",
    });
    let user = await getUserOfSpotifyAccount(spotifyMe);
    if (!user) {
      if (!globalPreferences.allowRegistrations) {
        logger.info(
          `${spotifyMe.display_name} tried to sign up, but registrations are closed`,
        );
        return res.redirect(`${get("CLIENT_ENDPOINT")}/registrations-disabled`);
      }
      const nbUsers = await getUserCount();
      user = await createUser(
        spotifyMe.display_name,
        spotifyMe.id,
        nbUsers === 0,
      );
      logger.info(
        `New user ${user.username}${nbUsers === 0 ? " (admin, first user)" : ""}`,
      );
    }
    await storeInUser("_id", user._id, {
      ...infos,
      spotifyId: spotifyMe.id,
      ...(spotifyMe.account_id
        ? { spotifyAccountId: spotifyMe.account_id }
        : {}),
      spotifyAuthDate: new Date(),
      spotifyReauthRequired: false,
    });
    const privateData = await getPrivateData();
    if (!privateData?.jwtPrivateKey) {
      throw new Error("No private data found, cannot sign JWT");
    }
    storeSessionCookie(
      req,
      res,
      user._id.toString(),
      privateData.jwtPrivateKey,
    );
    logger.info(`[${user.username}]: logged in`);
  } catch (e) {
    logger.error("Login failed", e);
    const params = new URLSearchParams(
      e instanceof RateLimitedError
        ? { error: "spotify_rate_limited", until: e.until.toISOString() }
        : { error: "login_failed" },
    );
    redirectTo = `${get("CLIENT_ENDPOINT")}/login?${params.toString()}`;
  }
  return res.redirect(redirectTo);
});

router.get("/spotify/me", logged, withHttpClient, async (req, res) => {
  const { client } = req as SpotifyRequest;

  try {
    const me = await client.me();
    res.status(200).send(me);
  } catch (e) {
    // Warned once when the account got flagged
    if (!(e instanceof SpotifyReauthRequiredError)) {
      logger.error(e);
    }
    res.status(500).send({ code: "SPOTIFY_ERROR" });
  }
});
