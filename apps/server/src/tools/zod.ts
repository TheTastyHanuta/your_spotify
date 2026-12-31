import { z } from "zod";

export function toBoolean(str: unknown) {
  if (typeof str === "boolean") {
    return str;
  }
  return str != null ? (str as string).toLowerCase() === "true" : undefined;
}

export function toNumber(str: unknown) {
  if (typeof str === "number") {
    return str;
  }
  return str ? parseFloat(str as string) : undefined;
}

// Ids in the database. Others are refused here, MongoDB would fail on them.
export const objectId = z.string().regex(/^[0-9a-f]{24}$/i);

export const spotifyId = z.string().regex(/^[0-9A-Za-z]{22}$/);

export const timezone = z.string().refine(isTimezone, "Unknown timezone");

// MongoDB reads one starting with $ as the name of a field
function isTimezone(name: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

export function toDate(str: unknown) {
  return str ? new Date(str as string) : undefined;
}
