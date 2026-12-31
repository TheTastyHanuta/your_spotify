import { createSelector } from "@reduxjs/toolkit";

import { RootState } from "../..";
import { isSnowing } from "../../../atmosphere";
import {
  getPresetDates,
  getRawIntervalDetail,
  RawIntervalDetail,
} from "../../../intervals";
import { fromReduxIntervalDetail } from "./utils";

const selectUserState = (state: RootState) => state.user;
// Not part of the state on purpose: selectors using it hand out fresh preset
// dates once those were recomputed, without anything being dispatched.
const selectPresetDates = () => getPresetDates();
// By default a selector called with the same state returns its last result
// without running its input selectors, so the dates would stand still.
const alwaysReadInputs = {
  argsMemoize: <F extends (...args: any[]) => unknown>(func: F) => func,
};

export const selectLoaded = createSelector(
  selectUserState,
  (state) => state.loaded,
);
export const selectUser = createSelector(
  selectUserState,
  (state) => state.user,
);
export const selectIntervalDetail = createSelector(
  [selectUserState, selectPresetDates],
  (state) => fromReduxIntervalDetail(state.intervalDetail),
  alwaysReadInputs,
);

export const selectRawIntervalDetail = createSelector(
  [selectUserState, selectPresetDates],
  (state): RawIntervalDetail =>
    getRawIntervalDetail(
      fromReduxIntervalDetail(state.intervalDetail),
      state.user ?? undefined,
    ),
  alwaysReadInputs,
);

export const selectRawAllInterval = createSelector(
  [selectUserState, selectPresetDates],
  (state): RawIntervalDetail =>
    getRawIntervalDetail(
      fromReduxIntervalDetail({ type: "userbased", index: 0 }),
      state.user ?? undefined,
    ),
  alwaysReadInputs,
);

export const selectPublicToken = createSelector(
  selectUserState,
  (state) => state.publicToken,
);
export const selectIsPublic = createSelector(selectPublicToken, (token) =>
  Boolean(token),
);
export const selectDarkMode = createSelector(
  selectUser,
  (user) => user?.settings.darkMode ?? "follow",
);
export const selectAtmosphere = createSelector(
  selectUser,
  (user) => user?.settings.atmosphere ?? "snow",
);
export const selectSnowing = createSelector(
  selectUser,
  selectAtmosphere,
  (user, atmosphere) => isSnowing(atmosphere, user?.christmasMusic),
);
export const selectTimezone = createSelector(
  selectUser,
  (user) => user?.settings.timezone ?? "follow",
);
export const selectDateFormat = createSelector(
  selectUser,
  (user) => user?.settings.dateFormat ?? "default",
);
export const selectWeekStartsOn = createSelector(
  selectUser,
  (user) => user?.settings.weekStartsOn ?? 1,
);
export const selectStatMeasurement = createSelector(
  selectUser,
  (user) => user?.settings.metricUsed ?? "number",
);
export const selectBlacklistedArtist = (artistId: string) =>
  createSelector(selectUser, (user) =>
    Boolean(user?.settings.blacklistedArtists?.find((art) => art === artistId)),
  );
export const selectBlacklistedArtists = createSelector(
  selectUser,
  (user) => user?.settings.blacklistedArtists ?? [],
);
