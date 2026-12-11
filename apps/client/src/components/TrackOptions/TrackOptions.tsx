import { MoreVert } from "@mui/icons-material";
import { IconButton, Popover } from "@mui/material";
import { MouseEvent, useRef } from "react";

import { useBooleanState, useIsGuest } from "../../services/hooks/hooks";
import { Track } from "../../services/types";
import { MenuTitle } from "../MenuTitle/MenuTitle";
import TrackOptionsContent from "../TrackOptionsContent";

import s from "./index.module.css";

interface TrackOptionsProps {
  track: Track;
  onRemove?: () => void;
}

export default function TrackOptions({ track, onRemove }: TrackOptionsProps) {
  const ref = useRef(null);
  const [isOpen, open, close] = useBooleanState();
  const isGuest = useIsGuest();

  const handleClick = (event: MouseEvent) => {
    event.stopPropagation();
    open();
  };

  if (isGuest) {
    return <div className={s.guest} />;
  }

  return (
    <>
      <IconButton
        ref={ref}
        size="small"
        aria-label="Track options"
        aria-haspopup="menu"
        aria-expanded={isOpen ? "true" : undefined}
        onClick={handleClick}
        disableRipple>
        <MoreVert fontSize="small" />
      </IconButton>
      <Popover
        open={isOpen}
        onClose={close}
        anchorEl={() => ref.current}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}>
        <MenuTitle>{track.name}</MenuTitle>
        <TrackOptionsContent
          onClose={close}
          track={track}
          onRemove={onRemove}
        />
      </Popover>
    </>
  );
}
