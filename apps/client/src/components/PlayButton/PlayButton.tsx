import { PlayArrow } from "@mui/icons-material";
import { IconButton } from "@mui/material";
import clsx from "clsx";
import { MouseEvent } from "react";

import { useIsGuest } from "../../services/hooks/hooks";
import { playTrack } from "../../services/redux/modules/user/thunk";
import { useAppDispatch } from "../../services/redux/tools";
import { SpotifyImage } from "../../services/types";
import IdealImage from "../IdealImage";

import s from "./index.module.css";

interface PlayButtonProps {
  id: string;
  // The song's name, for screen readers
  name: string;
  covers: SpotifyImage[];
  className?: string;
}

export default function PlayButton({
  id,
  name,
  covers,
  className,
}: PlayButtonProps) {
  const dispatch = useAppDispatch();
  const isGuest = useIsGuest();

  // Not a click on the row, which would select it in lists that select
  const play = (event: MouseEvent) => {
    event.stopPropagation();
    dispatch(playTrack(id));
  };

  return (
    <div className={clsx(s.root, className)}>
      <IdealImage
        images={covers}
        size={48}
        className={clsx("play-image", s.image)}
      />
      {/* Would play on the guest's own Spotify, which needs a login */}
      {!isGuest && (
        // Covers the whole image, so a click anywhere on the cover plays
        <IconButton
          onClick={play}
          aria-label={`Play ${name}`}
          className={clsx("play-button", s.button)}>
          <PlayArrow className={s.icon} />
        </IconButton>
      )}
    </div>
  );
}
