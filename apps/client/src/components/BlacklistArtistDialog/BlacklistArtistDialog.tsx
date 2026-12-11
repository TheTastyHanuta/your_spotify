import { Button } from "@mui/material";

import {
  blacklistArtist,
  unblacklistArtist,
} from "../../services/redux/modules/user/thunk";
import { useAppDispatch } from "../../services/redux/tools";
import Dialog from "../Dialog";
import SimpleDialogContent from "../SimpleDialogContent";

interface BlacklistArtistDialogProps {
  artistId?: string;
  artistName?: string;
  blacklisted: boolean;
  onClose?: () => void;
}

export default function BlacklistArtistDialog({
  artistId,
  artistName,
  blacklisted,
  onClose,
}: BlacklistArtistDialogProps) {
  const dispatch = useAppDispatch();

  const handleClose = () => onClose?.();

  const doBlacklist = async () => {
    if (!artistId) {
      return;
    }
    await dispatch(blacklistArtist(artistId));
    onClose?.();
  };

  const doUnblacklist = async () => {
    if (!artistId) {
      return undefined;
    }
    await dispatch(unblacklistArtist(artistId));
    onClose?.();
  };

  return (
    <>
      <Dialog
        maxWidth="sm"
        title={`Do you really want to blacklist ${artistName}?`}
        open={Boolean(artistId) && !blacklisted}
        onClose={handleClose}>
        <SimpleDialogContent
          message="Doing this will hide this artist from every computed statistics and song history."
          actions={
            <>
              <Button onClick={handleClose} sx={{ mr: 1 }}>
                Cancel
              </Button>
              <Button variant="contained" onClick={doBlacklist}>
                Blacklist {artistName}
              </Button>
            </>
          }
        />
      </Dialog>
      <Dialog
        maxWidth="sm"
        title={`Do you really want to unblacklist ${artistName}?`}
        open={Boolean(artistId) && blacklisted}
        onClose={handleClose}>
        <SimpleDialogContent
          message="Unblacklisting will result in having the artist back in the computed statistics and song history."
          actions={
            <>
              <Button onClick={handleClose} sx={{ mr: 1 }}>
                Cancel
              </Button>
              <Button variant="contained" onClick={doUnblacklist}>
                Restore {artistName}
              </Button>
            </>
          }
        />
      </Dialog>
    </>
  );
}
