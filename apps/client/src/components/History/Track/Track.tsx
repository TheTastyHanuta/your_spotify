import clsx from "clsx";
import { Fragment } from "react";

import { DateFormatter } from "../../../services/date";
import { useMobile } from "../../../services/hooks/hooks";
import { msToDuration } from "../../../services/stats";
import { Album, Artist, Track as TrackType } from "../../../services/types";
import { GridRowWrapper } from "../../Grid";
import InlineAlbum from "../../InlineAlbum";
import InlineArtist from "../../InlineArtist";
import InlineTrack from "../../InlineTrack";
import LongClickableTrack from "../../LongClickableTrack";
import PlayButton from "../../PlayButton";
import Text from "../../Text";
import TrackOptions from "../../TrackOptions";
import { trackGrid } from "./TrackGrid";

import s from "./index.module.css";

interface TrackProps {
  listenedAt?: Date;
  track: TrackType;
  artists: Artist[];
  album?: Album;
  // Offers to remove this listen in the row's menus
  onRemove?: () => void;
}

export default function Track({
  track,
  album,
  artists,
  listenedAt,
  onRemove,
}: TrackProps) {
  const [isMobile, isTablet] = useMobile();

  const columns = [
    {
      ...trackGrid.cover,
      node: (
        <PlayButton
          id={track.id}
          name={track.name}
          covers={album?.images ?? []}
        />
      ),
    },
    {
      ...trackGrid.title,
      node: (
        <div className={clsx("otext", s.names)}>
          <InlineTrack track={track} size="normal" element="div" />
          <div className="subtitle">
            {artists.map((art, k, a) => (
              <Fragment key={art.id}>
                <InlineArtist size="normal" artist={art} noStyle />
                {k !== a.length - 1 && ", "}
              </Fragment>
            ))}
          </div>
          {isMobile && listenedAt && (
            <div className="subtitle num">
              {DateFormatter.listenedAt(listenedAt)}
            </div>
          )}
        </div>
      ),
    },
    {
      ...trackGrid.album,
      node: !isTablet && album && (
        <InlineAlbum className="otext" size="normal" album={album} />
      ),
    },
    {
      ...trackGrid.duration,
      node: !isMobile && (
        <Text size="normal" className="num">
          {msToDuration(track.duration_ms)}
        </Text>
      ),
    },
    {
      ...trackGrid.listened,
      node: listenedAt && !isMobile && (
        <Text size="normal" className="num">
          {DateFormatter.listenedAt(listenedAt)}
        </Text>
      ),
    },
    {
      ...trackGrid.option,
      node: !isMobile && <TrackOptions track={track} onRemove={onRemove} />,
    },
  ];

  return (
    <LongClickableTrack track={track} onRemove={onRemove}>
      <GridRowWrapper
        className={clsx("play-button-holder", s.row)}
        columns={columns}
      />
    </LongClickableTrack>
  );
}
