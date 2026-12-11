import { Button } from "@mui/material";
import { useEffect, useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import { useDispatch } from "react-redux";

import Dialog from "../../../components/Dialog";
import InlineTrack from "../../../components/InlineTrack";
import ItemRow, { ArtistNames } from "../../../components/ItemRow";
import Loader from "../../../components/Loader";
import LoadingButton from "../../../components/LoadingButton";
import Section from "../../../components/Section";
import Text from "../../../components/Text";
import { api } from "../../../services/apis/api";
import { DateFormatter } from "../../../services/date";
import { useMobile } from "../../../services/hooks/hooks";
import { useInfiniteScroll } from "../../../services/hooks/scrolling";
import { Interval } from "../../../services/intervals";
import { alertMessage } from "../../../services/redux/modules/message/reducer";
import {
  Timesplit,
  TrackInfoWithFullArtistAlbum,
} from "../../../services/types";

import s from "./index.module.css";

// The list ignores the period; a constant so it loads once
const NO_INTERVAL: Interval = {
  timesplit: Timesplit.all,
  start: new Date(0),
  end: new Date(0),
};

export default function RemovedListens() {
  const dispatch = useDispatch();
  const [isMobile] = useMobile();
  const { items, hasMore, onNext, updateItems, clear, dataLength } =
    useInfiniteScroll(NO_INTERVAL, (_start, _end, nb, offset) =>
      api.getRemovedListens(nb, offset),
    );

  // A second click while a restore runs would shift the next page twice
  const [restoring, setRestoring] = useState<string[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [restoringAll, setRestoringAll] = useState(false);

  useEffect(() => {
    api
      .getRemovedListensCount()
      .then(({ data }) => setTotalCount(data.count))
      .catch(console.error);
  }, []);

  const restore = async (listen: TrackInfoWithFullArtistAlbum) => {
    setRestoring((ids) => [...ids, listen._id]);
    try {
      await api.restoreListens([listen._id]);
    } catch (e) {
      setRestoring((ids) => ids.filter((id) => id !== listen._id));
      console.error(e);
      dispatch(
        alertMessage({
          level: "error",
          message: "Could not restore the listen",
        }),
      );
      return;
    }
    updateItems((prev) => prev.filter((item) => item._id !== listen._id), -1);
    setTotalCount((n) => (n !== null ? Math.max(0, n - 1) : null));
    dispatch(
      alertMessage({
        level: "info",
        message: `Restored "${listen.track.name}" to your stats`,
      }),
    );
  };

  const restoreAll = async () => {
    setRestoringAll(true);
    try {
      const { data } = await api.restoreAllListens();
      clear();
      setTotalCount(0);
      setConfirmAll(false);
      dispatch(
        alertMessage({
          level: "info",
          message: `Restored ${data.restored.toLocaleString()} ${data.restored === 1 ? "listen" : "listens"} to your stats`,
        }),
      );
    } catch (e) {
      console.error(e);
      dispatch(
        alertMessage({
          level: "error",
          message: "Could not restore all listens",
        }),
      );
    } finally {
      setRestoringAll(false);
    }
  };

  const shownCount = totalCount ?? (hasMore ? null : items.length);
  const title =
    shownCount && shownCount > 0 ? (
      <>
        Removed listens (
        <span className="num">{shownCount.toLocaleString()}</span>)
      </>
    ) : (
      "Removed listens"
    );

  return (
    <Section
      title={title}
      right={
        items.length > 0 ? (
          <Button
            size="small"
            disabled={restoringAll}
            onClick={() => setConfirmAll(true)}>
            Restore all
          </Button>
        ) : undefined
      }>
      <Text element="span" className={s.intro} size="normal" greyed>
        Listens you removed from your history. They are excluded from all stats
        until you restore them.
      </Text>
      {!hasMore && items.length === 0 && (
        <Text className={s.none} size="normal">
          No removed listens.
        </Text>
      )}
      <InfiniteScroll
        dataLength={dataLength}
        hasChildren={items.length > 0}
        next={onNext}
        hasMore={hasMore}
        loader={<Loader />}>
        {items.map((listen) => (
          <ItemRow
            key={listen._id}
            image={listen.track.full_album.images}
            play={listen.track}
            title={<InlineTrack track={listen.track} size="normal" />}
            subtitle={
              // On phones the date gets its own line, like in the history
              isMobile ? (
                <>
                  <ArtistNames artists={listen.track.full_artists} />
                  <Text size="normal" greyed className="num">
                    {DateFormatter.listenedAt(new Date(listen.played_at))}
                  </Text>
                </>
              ) : (
                <ArtistNames
                  artists={listen.track.full_artists}
                  prefix={
                    <>
                      <span className="num">
                        {DateFormatter.listenedAt(new Date(listen.played_at))}
                      </span>
                      {" · "}
                    </>
                  }
                />
              )
            }
            right={
              <Button
                size="small"
                disabled={restoringAll || restoring.includes(listen._id)}
                onClick={() => void restore(listen)}>
                Restore
              </Button>
            }
          />
        ))}
      </InfiniteScroll>
      <Dialog
        title="Restore all removed listens?"
        open={confirmAll}
        onClose={() => !restoringAll && setConfirmAll(false)}>
        <Text element="p" size="normal" className={s.dialogText}>
          {shownCount
            ? `All ${shownCount.toLocaleString()} removed listens will count toward your stats and history again.`
            : "All removed listens will count toward your stats and history again."}
        </Text>
        <div className={s.dialogActions}>
          <Button onClick={() => setConfirmAll(false)} disabled={restoringAll}>
            Cancel
          </Button>
          <LoadingButton
            loading={restoringAll}
            variant="contained"
            onClick={() => void restoreAll()}>
            Restore all
          </LoadingButton>
        </div>
      </Dialog>
    </Section>
  );
}
