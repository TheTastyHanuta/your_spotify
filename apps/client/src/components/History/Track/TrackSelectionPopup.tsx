import { Popover } from "@mui/material";
import { useDispatch } from "react-redux";

import { useIsGuest } from "../../../services/hooks/hooks";
import { setPlaylistContext } from "../../../services/redux/modules/playlist/reducer";
import { MenuTitle } from "../../MenuTitle/MenuTitle";
import { VirtualElement } from "../../RightClickable/RightClickable";
import { MenuItem } from "../../ui/MenuItem/MenuItem";

interface TrackSelectionPopupProps {
  anchor: VirtualElement | undefined;
  onClose: () => void;
  songIds: string[];
  // Number of selected listen rows when multiple listens can share a song
  listenCount?: number;
  // Removes the selected listens from the stats
  onRemove?: () => void;
}

export function TrackSelectionPopup({
  anchor,
  onClose,
  songIds,
  listenCount,
  onRemove,
}: TrackSelectionPopupProps) {
  const dispatch = useDispatch();
  const isGuest = useIsGuest();

  const handlePlaylist = () => {
    onClose();
    dispatch(setPlaylistContext({ type: "specific", songIds }));
  };

  // Its actions need the owner's account
  if (isGuest) {
    return null;
  }

  const songLabel = `${songIds.length} ${songIds.length === 1 ? "song" : "songs"}`;
  const title =
    listenCount === undefined
      ? `${songLabel} selected`
      : listenCount === songIds.length
        ? `${listenCount} ${listenCount === 1 ? "listen" : "listens"} selected`
        : `${listenCount} ${listenCount === 1 ? "listen" : "listens"} selected (${songLabel})`;
  const removeCount = listenCount ?? songIds.length;

  return (
    <Popover
      open={Boolean(anchor)}
      onClose={onClose}
      anchorEl={anchor ? { ...anchor, nodeType: 1 } : undefined}
      // PaperProps={{ className: s.root }}
      transformOrigin={{ horizontal: "left", vertical: "top" }}
      anchorOrigin={{ horizontal: "left", vertical: "bottom" }}>
      <MenuTitle>{title}</MenuTitle>
      <MenuItem onClick={handlePlaylist}>Add to playlist</MenuItem>
      {onRemove && (
        <MenuItem
          destructive
          onClick={() => {
            onClose();
            onRemove();
          }}>
          {removeCount === 1
            ? "Remove listen"
            : `Remove ${removeCount} listens`}
        </MenuItem>
      )}
    </Popover>
  );
}
