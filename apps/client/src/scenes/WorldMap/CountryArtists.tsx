import { useSelector } from "react-redux";
import { Link, Navigate, useSearchParams } from "react-router-dom";

import ListPage from "../../components/ListPage";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../services/redux/modules/user/selector";
import { plural } from "../../services/tools";
import { countryName, shareLabel } from "./map";
import { artistRow } from "./rows";

// All artists of one country, at /world-map/artists?country=DE; anything but
// a country code goes back to the map before a request
export default function CountryArtists() {
  const [params] = useSearchParams();
  const country = params.get("country") ?? "";
  return /^[A-Z]{2}$/.test(country) ? (
    <ArtistsOf key={country} country={country} />
  ) : (
    <Navigate to="/world-map" replace />
  );
}

function ArtistsOf({ country }: { country: string }) {
  const { interval } = useSelector(selectRawIntervalDetail);
  const result = useAPI(
    api.getCountryArtists,
    interval.start,
    interval.end,
    country,
  );
  // Not read inside lead: the React Compiler would read it before the load
  const share = result
    ? (result.countryPlays / (result.totalPlays || 1)) * 100
    : 0;
  const name = countryName(country);
  return (
    <ListPage
      title="Artists"
      back={{ to: `/world-map?country=${country}`, label: "World map" }}
      items={result?.artists ?? null}
      count={(n) => plural(n, "artist")}
      empty={`No artists from ${name} played in this period.`}
      row={artistRow}
      complete
      lead={({ artist }) => ({
        images: artist.images,
        round: true,
        name,
        nameText: name,
        meta: (
          <>
            <span className="num">{shareLabel(share)}</span> of your plays ·
            most played: <Link to={`/artist/${artist.id}`}>{artist.name}</Link>
          </>
        ),
      })}
    />
  );
}
