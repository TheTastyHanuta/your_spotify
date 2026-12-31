import {
  deleteAllInfosFromUserId,
  deleteAllOrphanTracks,
  deleteUser as dbDeleteUser,
} from "../database";
import {
  blockImports,
  deleteImports,
  unblockImports,
} from "./importers/importer";
import { longWriteDbLock } from "./lock";
import { logger } from "./logger";

export const deleteUser = async (userId: string) => {
  logger.info(`Deleting user ${userId}`);
  blockImports(userId);
  try {
    await deleteImports(userId);
    await longWriteDbLock.lock();
    try {
      await deleteAllInfosFromUserId(userId);
      await dbDeleteUser(userId);
      await deleteAllOrphanTracks();
    } finally {
      // The polling loop waits on this lock, leaving it held stops tracking
      longWriteDbLock.unlock();
    }
  } finally {
    unblockImports(userId);
  }
};
