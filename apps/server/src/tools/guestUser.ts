import type { User } from "../database/schemas/user";

// What /me tells share-link guests about the account. An allow list, so a
// field added to users later stays private unless it is added here. The guest
// already has publicToken: it is in their link, and sharing a page needs it.
export const guestUserOf = ({
  _id,
  username,
  publicToken,
  firstListenedAt,
  settings,
}: User) => ({
  _id,
  username,
  publicToken,
  firstListenedAt,
  settings: {
    historyLine: settings.historyLine,
    preferredStatsPeriod: settings.preferredStatsPeriod,
    nbElements: settings.nbElements,
    metricUsed: settings.metricUsed,
    darkMode: settings.darkMode,
    atmosphere: settings.atmosphere,
    timezone: settings.timezone,
    dateFormat: settings.dateFormat,
    weekStartsOn: settings.weekStartsOn,
  },
});
