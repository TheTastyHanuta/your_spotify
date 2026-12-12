import { formatDuration, intervalToDuration } from "date-fns";

import InlineArtist from "../../components/InlineArtist";
import InlineTrack from "../../components/InlineTrack";
import ItemRow, { ArtistNames } from "../../components/ItemRow";
import Text from "../../components/Text";
import {
  DiscoveriesResponse,
  DiscoveryOverviewResponse,
  HookedArtist,
  HookedSong,
} from "../../services/apis/api";
import { DateFormatter } from "../../services/date";
import { phaseNote, phaseWeeks, phaseWhen } from "../../services/hooked";
import HookShape from "./HookShape";

import s from "./index.module.css";

// The rows of the Discoveries lists, shared by the page's sections and the
// full lists behind "See all"

// The two lists of the "New songs" section, overview keys by tab
export const NEW_SONG_TABS = [
  { value: "new", label: "By new artists" },
  { value: "known", label: "By known artists" },
];
export const NEW_SONG_TAB_VALUES = ["new", "known"] as const;
export const newSongList = {
  new: "newArtistTracks",
  known: "knownArtistTracks",
} as const;
export const newSongInfo = (tab: string) =>
  tab === "known"
    ? "Songs heard for the first time in this period, by artists you had played before it"
    : "Songs heard for the first time in this period, by artists also first heard in it";
export const newSongEmpty = (tab: string) =>
  tab === "known"
    ? "No new songs by artists you knew in this period."
    : "No new songs by new artists in this period.";

export const RELEASES_INFO =
  "Songs, albums and singles released in this period that you played in it, most played first. A song counts from its earliest version, often the single. Day one: first played on the release day";
export const OLD_NEW_INFO =
  "Songs you heard for the first time in this period that came out in a year at least 5 years before the one you first heard them";
export const OLD_NEW_EMPTY = "No old song was new to you in this period.";

type NewArtist = DiscoveriesResponse[number];
type NewTrack = DiscoveryOverviewResponse["knownArtistTracks"][number];
type Comeback = DiscoveryOverviewResponse["comebacks"][number];

// "1 year 3 months", at least "1 month"
export const breakLength = (from: Date, to: Date) => {
  const { years, months } = intervalToDuration({ start: from, end: to });
  return (
    formatDuration({ years, months }, { format: ["years", "months"] }) ||
    "1 month"
  );
};

// Plays in a row's right column
export function Plays({ n }: { n: number }) {
  return <span className="num">{n.toLocaleString()}</span>;
}

export const newArtistRow = (item: NewArtist, index: number) => (
  <ItemRow
    key={item.artist.id}
    rank={index + 1}
    image={item.artist.images}
    round
    title={<InlineArtist artist={item.artist} size="normal" />}
    subtitle={
      <Text size="normal" greyed className={s.ellipsis}>
        First heard
        {item.firstTrack && (
          <>
            {" "}
            <InlineTrack track={item.firstTrack} size="normal" noStyle />
          </>
        )}{" "}
        on {DateFormatter.toDayMonthYear(new Date(item.first))}
      </Text>
    }
    right={<Plays n={item.plays} />}
  />
);

export const newTrackRow = (item: NewTrack, index: number) => (
  <ItemRow
    key={item.track.id}
    rank={index + 1}
    image={item.track.full_album.images}
    play={item.track}
    title={<InlineTrack track={item.track} size="normal" />}
    subtitle={<ArtistNames artists={item.track.full_artists} />}
    right={<Plays n={item.plays} />}
  />
);

export const comebackRow = (item: Comeback, index: number) => (
  <ItemRow
    key={item.artist.id}
    rank={index + 1}
    image={item.artist.images}
    round
    title={<InlineArtist artist={item.artist} size="normal" />}
    subtitle={`Back after ${breakLength(new Date(item.lastBefore), new Date(item.back))}, on ${DateFormatter.toDayMonthYear(new Date(item.back))}`}
    right={<Plays n={item.plays} />}
  />
);

// "Hooked 10 Jan · 7 weeks · known 3 months · artists" or "Came back 3 Mar ·
// 5 weeks · after 2 years · artists", the weeks drawn beside the plays in
// them. when: the start day's text.
export const makeHookedRow =
  (when?: (day: string) => string) => (item: HookedSong, index: number) => (
    <ItemRow
      // A song can hook and come back in one period
      key={`${item.track.id}-${item.start}`}
      rank={index + 1}
      image={item.track.full_album.images}
      play={item.track}
      title={<InlineTrack track={item.track} size="normal" />}
      subtitle={
        <ArtistNames
          artists={item.track.full_artists}
          prefix={`${phaseWhen(item, when)} · ${phaseWeeks(item)} · ${phaseNote(item)} · `}
        />
      }
      right={
        <span className={s.hookRight}>
          <HookShape hook={item} />
          <Plays n={item.plays} />
        </span>
      }
    />
  );

export const hookedRow = makeHookedRow();

// "Deep dive 10 Jan · 4 weeks · known 3 years" or "Dove in again 3 Mar ·
// 3 weeks · after 2 years", like the songs' rows
export const makeHookedArtistRow =
  (when?: (day: string) => string) => (item: HookedArtist, index: number) => (
    <ItemRow
      // An artist can dive and dive again in one period
      key={`${item.artist.id}-${item.start}`}
      rank={index + 1}
      image={item.artist.images}
      round
      title={<InlineArtist artist={item.artist} size="normal" />}
      subtitle={
        <Text size="normal" greyed className={s.ellipsis}>
          {`${phaseWhen(item, when, "artist")} · ${phaseWeeks(item)} · ${phaseNote(item)}`}
        </Text>
      }
      right={
        <span className={s.hookRight}>
          <HookShape hook={item} />
          <Plays n={item.plays} />
        </span>
      }
    />
  );

export const hookedArtistRow = makeHookedArtistRow();
