import { createAction, createReducer } from "@reduxjs/toolkit";

import { api } from "../../../apis/api";
import { presetIntervals } from "../../../intervals";
import { setAdmin } from "../admin/thunk";
import {
  changeUsername,
  checkLogged,
  deletePublicToken,
  generateNewPublicToken,
  setAtmosphere,
  setDarkMode,
} from "./thunk";
import { ReduxIntervalDetail, User } from "./types";
import { intervalDetailToRedux } from "./utils";

interface UserReducer {
  loaded: boolean;
  user: User | null;
  intervalDetail: ReduxIntervalDetail;
  publicToken: string | null;
}

const initialState: UserReducer = {
  loaded: false,
  user: null,
  intervalDetail: intervalDetailToRedux(presetIntervals[0]),
  publicToken: null,
};

export const logout = createAction("@user/logout");
export const setDataInterval =
  createAction<ReduxIntervalDetail>("@user/set-interval");
export const setPublicToken = createAction<string | null>(
  "@user/set-public-token",
);
export default createReducer(initialState, (builder) => {
  builder.addCase(logout, (state) => {
    state.user = null;
    state.publicToken = null;
    api.publicToken = null;
  });

  builder.addCase(setPublicToken, (state, { payload }) => {
    state.publicToken = payload;
    api.publicToken = payload;
  });

  builder.addCase(checkLogged.fulfilled, (state, { payload }) => {
    state.user = payload;
    state.loaded = true;
    // The server doesn't know the share link's token (anymore), so this is
    // nobody or the user logged in here, not a guest
    if (payload?.publicToken !== state.publicToken) {
      state.publicToken = null;
      api.publicToken = null;
    }
    if (state.user) {
      state.user.isGuest = !!api.publicToken;
    }
  });

  builder.addCase(changeUsername.fulfilled, (state, { meta: { arg } }) => {
    if (state.user) {
      state.user.username = arg;
    }
  });

  builder.addCase(generateNewPublicToken.fulfilled, (state, { payload }) => {
    if (!state.user) {
      return;
    }
    state.user.publicToken = payload;
  });

  builder.addCase(deletePublicToken.fulfilled, (state) => {
    if (!state.user) {
      return;
    }
    state.user.publicToken = null;
  });

  builder.addCase(setDataInterval, (state, { payload }) => {
    state.intervalDetail = payload;
  });

  builder.addCase(setDarkMode.pending, (state, { meta: { arg } }) => {
    if (!state.user) {
      return;
    }
    state.user.settings.darkMode = arg;
  });

  builder.addCase(setAtmosphere.pending, (state, { meta: { arg } }) => {
    if (!state.user) {
      return;
    }
    state.user.settings.atmosphere = arg;
  });

  builder.addCase(setAdmin.fulfilled, (state, { meta: { arg } }) => {
    if (state.user && state.user._id === arg.id) {
      state.user.admin = arg.status;
    }
  });
});
