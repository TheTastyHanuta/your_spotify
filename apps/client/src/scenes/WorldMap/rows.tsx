import InlineArtist from "../../components/InlineArtist";
import ItemRow from "../../components/ItemRow";
import { CountryArtistsResponse } from "../../services/apis/api";

// A country's artist, on the map's page and in the full list
export const artistRow = (
  { artist, plays }: CountryArtistsResponse["artists"][number],
  index: number,
) => (
  <ItemRow
    key={artist.id}
    rank={index + 1}
    image={artist.images}
    round
    title={<InlineArtist artist={artist} size="normal" />}
    right={<span className="num">{plays.toLocaleString()}</span>}
  />
);
