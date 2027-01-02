import { Schema, Types } from "mongoose";

export type DarkModeType = "follow" | "dark" | "light";
export type AtmosphereType = "off" | "auto" | "snow";

export interface User {
  _id: Types.ObjectId;
  username: string;
  admin: boolean;
  spotifyId: string | null;
  // Spotify's account_id, missing until the first login that returned one
  spotifyAccountId?: string;
  expiresIn: number;
  accessToken: string | null;
  refreshToken: string | null;
  spotifyAuthDate?: Date;
  spotifyReauthRequired?: boolean;
  settings: {
    historyLine: boolean;
    preferredStatsPeriod: string;
    nbElements: number;
    metricUsed: "number" | "duration";
    darkMode: DarkModeType;
    atmosphere: AtmosphereType;
    timezone: string | undefined;
    dateFormat: string;
    // 0 is Sunday, 1 is Monday
    weekStartsOn: number;
    blacklistedArtists: string[];
  };
  lastImport: string | null;
  publicToken: string | null;
  firstListenedAt?: Date;
}

export const UserSchema = new Schema<User>(
  {
    username: { type: String, required: true },
    admin: { type: Boolean, default: false },
    spotifyId: { type: String, required: true, unique: true, index: true },
    spotifyAccountId: { type: String, unique: true, sparse: true },
    expiresIn: { type: Number, default: 0 },
    accessToken: { type: String, default: null },
    refreshToken: { type: String, default: null },
    spotifyAuthDate: { type: Date },
    spotifyReauthRequired: { type: Boolean },
    settings: {
      historyLine: { type: Boolean, default: true },
      preferredStatsPeriod: { type: String, default: "day" },
      nbElements: { type: Number, default: 10 },
      metricUsed: {
        type: String,
        enum: ["number", "duration"],
        default: "number",
      },
      darkMode: {
        type: String,
        enum: ["follow", "dark", "light"],
        default: "follow",
      },
      atmosphere: {
        type: String,
        enum: ["off", "auto", "snow"],
        default: "snow",
      },
      blacklistedArtists: [{ type: String }],
      timezone: { type: String, default: undefined, required: false },
      dateFormat: { type: String, required: true },
      weekStartsOn: { type: Number, min: 0, max: 6, default: 1 },
    },
    lastImport: { type: String, default: null },
    publicToken: { type: String, default: null, index: true },
    firstListenedAt: { type: Date },
  },
  { toJSON: { virtuals: true }, toObject: { virtuals: true } },
);
