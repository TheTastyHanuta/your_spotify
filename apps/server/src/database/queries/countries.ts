import { Artist } from "../schemas/artist";
import { User } from "../schemas/user";
import { getArtistPlays } from "./insights";

// Artists per country the page shows without another request
const NB_TOP = 8;

type ArtistPlays = {
  artist?: Pick<Artist, "id" | "name" | "images" | "mbCountry">;
  plays: number;
};

const withPlays = ({ artist, plays }: ArtistPlays) => ({
  artist: { id: artist!.id, name: artist!.name, images: artist!.images },
  plays,
});

// Plays per artist's country, most played first. perArtist is sorted by plays,
// so each country gets its artists from most to least played.
export function groupByCountry(perArtist: ArtistPlays[]) {
  const countries = new Map<
    string,
    { plays: number; artists: number; top: ReturnType<typeof withPlays>[] }
  >();
  let totalPlays = 0;
  let coveredPlays = 0;
  for (const row of perArtist) {
    totalPlays += row.plays;
    const country = row.artist?.mbCountry;
    if (!country) {
      continue;
    }
    coveredPlays += row.plays;
    const entry = countries.get(country) ?? { plays: 0, artists: 0, top: [] };
    entry.plays += row.plays;
    entry.artists += 1;
    if (entry.top.length < NB_TOP) {
      entry.top.push(withPlays(row));
    }
    countries.set(country, entry);
  }
  return {
    totalPlays,
    coveredPlays,
    countries: [...countries.entries()]
      .sort(([ca, a], [cb, b]) => b.plays - a.plays || ca.localeCompare(cb))
      .map(([country, entry]) => ({ country, ...entry })),
  };
}

export const getCountries = async (user: User, start: Date, end: Date) =>
  groupByCountry(await getArtistPlays(user, start, end));

export const getCountryArtists = async (
  user: User,
  start: Date,
  end: Date,
  country: string,
) => {
  const perArtist = await getArtistPlays(user, start, end);
  const played = (rows: ArtistPlays[]) =>
    rows.reduce((sum, row) => sum + row.plays, 0);
  const artists = perArtist.filter((row) => row.artist?.mbCountry === country);
  return {
    totalPlays: played(perArtist),
    countryPlays: played(artists),
    artists: artists.map(withPlays),
  };
};
