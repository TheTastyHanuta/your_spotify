import { ReactNode, useState } from "react";
import { Link } from "react-router-dom";

import {
  OldNewSong,
  ReleaseAlbum,
  ReleaseSong,
  ReleasesResponse,
} from "../../services/apis/api";
import AddToPlaylist from "../AddToPlaylist";
import InlineAlbum from "../InlineAlbum";
import InlineTrack from "../InlineTrack";
import ItemRow, { ArtistNames, RowsSkeleton } from "../ItemRow";
import ListPage, { NB_SHOWN, seeAll } from "../ListPage";
import Section from "../Section";
import Text from "../Text";
import { oldNewNote, releaseNote } from "./releaseNote";

// The rows of releases and their section, shared by Discoveries, Taste's
// release years and the Recap

const plays = (n: number) => <span className="num">{n.toLocaleString()}</span>;

export const releaseSongRow = (item: ReleaseSong, index: number) => (
  <ItemRow
    key={item.track.id}
    rank={index + 1}
    image={item.track.full_album.images}
    play={item.track}
    title={<InlineTrack track={item.track} size="normal" />}
    subtitle={
      <ArtistNames
        artists={item.track.full_artists}
        prefix={`${releaseNote(item)} · `}
      />
    }
    right={plays(item.plays)}
  />
);

export const releaseAlbumRow = (item: ReleaseAlbum, index: number) => (
  <ItemRow
    key={item.album.id}
    rank={index + 1}
    image={item.album.images}
    title={<InlineAlbum album={item.album} size="normal" />}
    subtitle={
      <ArtistNames
        artists={item.album.full_artists}
        prefix={`${releaseNote(item)} · `}
      />
    }
    right={plays(item.plays)}
  />
);

export const oldNewRow = (item: OldNewSong, index: number) => (
  <ItemRow
    key={item.track.id}
    rank={index + 1}
    image={item.track.full_album.images}
    play={item.track}
    title={<InlineTrack track={item.track} size="normal" />}
    subtitle={
      <ArtistNames
        artists={item.track.full_artists}
        prefix={`${oldNewNote(item)} · `}
      />
    }
    right={plays(item.plays)}
  />
);

const RELEASE_TABS = [
  { value: "songs", label: "Songs" },
  { value: "albums", label: "Albums" },
];
export const RELEASE_TAB_VALUES = ["songs", "albums"] as const;
type ReleaseTab = (typeof RELEASE_TAB_VALUES)[number];

export const releaseEmpty = (tab: ReleaseTab, when: string) =>
  `No ${tab === "songs" ? "song" : "album or single"} released ${when} was played.`;

interface ReleaseSectionProps {
  title: string;
  info: string;
  releases: ReleasesResponse | null | undefined;
  // The full list behind "See all", opened on the tab
  link: (tab: ReleaseTab) => string;
  // "in this period", "in 2026"
  when: string;
}

export function ReleaseSection({
  title,
  info,
  releases,
  link,
  when,
}: ReleaseSectionProps) {
  const [tab, setTab] = useState<ReleaseTab>("songs");
  const items = releases?.[tab];
  return (
    <Section
      title={title}
      info={info}
      tabs={RELEASE_TABS}
      tab={tab}
      onTab={(value) => setTab(value as ReleaseTab)}
      link={seeAll(items, link(tab))}
      right={
        tab === "songs" &&
        releases &&
        releases.songs.length > 0 && (
          <AddToPlaylist
            context={{
              type: "specific",
              songIds: releases.songs
                .slice(0, NB_SHOWN)
                .map((item) => item.track.id),
            }}
          />
        )
      }>
      {!releases ? (
        <RowsSkeleton />
      ) : items!.length === 0 ? (
        <Text size="normal" greyed>
          {releaseEmpty(tab, when)}
        </Text>
      ) : tab === "songs" ? (
        releases.songs.slice(0, NB_SHOWN).map(releaseSongRow)
      ) : (
        releases.albums.slice(0, NB_SHOWN).map(releaseAlbumRow)
      )}
    </Section>
  );
}

const playsText = (n: number) => (
  <>
    {plays(n)} {n === 1 ? "play" : "plays"}
  </>
);

interface ReleaseListProps {
  title: string;
  back: { to: string; label: string };
  info: string;
  releases: ReleasesResponse | null | undefined;
  tab: ReleaseTab;
  onTab: (tab: ReleaseTab) => void;
  when: string;
  hideInterval?: boolean;
  actions?: ReactNode;
}

// The full lists behind a release section's "See all"
export function ReleaseList({
  title,
  back,
  info,
  releases,
  tab,
  onTab,
  when,
  hideInterval,
  actions,
}: ReleaseListProps) {
  const common = {
    title,
    back,
    info,
    tabs: RELEASE_TABS,
    tab,
    onTab: (value: string) => onTab(value as ReleaseTab),
    empty: releaseEmpty(tab, when),
    hideInterval,
    actions,
  };
  if (tab === "albums") {
    return (
      <ListPage
        {...common}
        items={releases?.albums ?? null}
        count={(n) =>
          `${n.toLocaleString()} ${n === 1 ? "release" : "releases"}`
        }
        row={releaseAlbumRow}
        lead={(item) => ({
          images: item.album.images,
          name: <Link to={`/album/${item.album.id}`}>{item.album.name}</Link>,
          nameText: item.album.name,
          meta: (
            <>
              {releaseNote(item)} · {playsText(item.plays)}
            </>
          ),
        })}
      />
    );
  }
  return (
    <ListPage
      {...common}
      items={releases?.songs ?? null}
      count={(n) => `${n.toLocaleString()} ${n === 1 ? "song" : "songs"}`}
      row={releaseSongRow}
      right={
        releases &&
        releases.songs.length > 0 && (
          <AddToPlaylist
            context={{
              type: "specific",
              songIds: releases.songs.map((item) => item.track.id),
            }}
          />
        )
      }
      lead={(item) => ({
        images: item.track.full_album.images,
        name: <Link to={`/song/${item.track.id}`}>{item.track.name}</Link>,
        nameText: item.track.name,
        meta: (
          <>
            {releaseNote(item)} · {playsText(item.plays)}
          </>
        ),
      })}
    />
  );
}
