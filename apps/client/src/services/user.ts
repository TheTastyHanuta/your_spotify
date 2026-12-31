import { startOfDay } from "date-fns";

// Where "All time" starts. The server returns only plays after the start, so
// one at midnight needs the day before.
export function getFirstListenedAt(firstPlay: Date) {
  return startOfDay(new Date(firstPlay.getTime() - 1));
}
