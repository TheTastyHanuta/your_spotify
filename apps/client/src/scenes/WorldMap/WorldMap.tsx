import clsx from "clsx";
import { RefObject, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";

import IdealImage from "../../components/IdealImage";
import { RowsSkeleton } from "../../components/ItemRow";
import { NB_SHOWN } from "../../components/ListPage";
import PageHero from "../../components/PageHero";
import Section, { SectionTabs } from "../../components/Section";
import Text from "../../components/Text";
import { api, CountriesResponse } from "../../services/apis/api";
import { useAPI, useMobile } from "../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../services/redux/modules/user/selector";
import { plural } from "../../services/tools";
import { countryName, Region, scaleTicks, shareLabel, type World } from "./map";
import MapStage from "./MapStage";
import { artistRow } from "./rows";

import s from "./index.module.css";

const REGIONS: Region[] = [
  "World",
  "Europe",
  "Americas",
  "Asia",
  "Africa",
  "Oceania",
];
// Countries tried for the page's colour: a black and white picture has none
const NB_TINT = 8;

// share: percentage of all plays, also those of artists without a country
export type Country = CountriesResponse["countries"][number] & {
  share: number;
};

export default function WorldMap() {
  const { interval } = useSelector(selectRawIntervalDetail);
  const result = useAPI(api.getCountries, interval.start, interval.end);
  const world = useWorld();
  const [region, setRegion] = useState<Region | null>("World");
  const [hovered, setHovered] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();

  // Not read inside map: the React Compiler could read it before the load
  const totalPlays = result?.totalPlays || 1;
  const countries = (result?.countries ?? []).map((country) => ({
    ...country,
    share: (country.plays / totalPlays) * 100,
  }));
  const asked = params.get("country");
  const selected =
    countries.find(({ country }) => country === asked) ?? countries[0];
  const heading = useRef<HTMLHeadingElement>(null);
  const [, singleColumn] = useMobile();
  const select = (country: string) =>
    setParams(
      (old) => {
        old.set("country", country);
        return old;
      },
      { replace: true },
    );

  return (
    <div>
      <PageHero
        title="World map"
        tintImages={countries
          .slice(0, NB_TINT)
          .map(({ top }) => top[0]!.artist.images)}>
        <div className={s.stage}>
          {world === "failed" ? (
            <p className={s.failed}>
              The map could not be loaded. Reload the page to try again.
            </p>
          ) : (
            world && (
              <MapStage
                world={world}
                region={region}
                onRegion={setRegion}
                countries={countries}
                selected={selected?.country}
                hovered={hovered}
                onHover={setHovered}
                onSelect={select}
              />
            )
          )}
        </div>
        <div className={s.under}>
          <div className={s.regions}>
            <SectionTabs
              label="Region"
              tabs={REGIONS.map((name) => ({ value: name, label: name }))}
              tab={region ?? false}
              onTab={(name) => setRegion(name as Region)}
            />
          </div>
          {countries[0] && <Scale topShare={countries[0].share} />}
        </div>
      </PageHero>
      {result && !selected ? (
        <Section title="Countries" className={s.empty}>
          <Text size="normal" greyed>
            {result.totalPlays === 0
              ? "Nothing played in this period."
              : "No countries known yet. They are looked up on MusicBrainz in the background, which can take a few hours when it is busy."}
          </Text>
        </Section>
      ) : (
        <div className={clsx("ruled-columns", s.work)}>
          {result && selected ? (
            <>
              <SelectedCountry
                heading={heading}
                country={selected}
                rank={countries.indexOf(selected) + 1}
                total={countries.length}
              />
              <Countries
                countries={countries}
                covered={(result.coveredPlays / totalPlays) * 100}
                selected={selected}
                hovered={hovered}
                onHover={setHovered}
                onSelect={(country) => {
                  select(country);
                  // Its artists are far above the list then
                  if (singleColumn) {
                    heading.current?.focus({ preventScroll: true });
                    heading.current?.scrollIntoView();
                  }
                }}
              />
            </>
          ) : (
            <>
              <Section title="Top artists">
                <RowsSkeleton />
              </Section>
              <Section title="Countries">
                <RowsSkeleton />
              </Section>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// The shapes are only loaded with this page
function useWorld() {
  const [world, setWorld] = useState<World | "failed" | null>(null);
  useEffect(() => {
    import("./world.json")
      .then((json) => setWorld(json.default))
      .catch((error) => {
        console.error(error);
        setWorld("failed");
      });
  }, []);
  return world;
}

function Scale({ topShare }: { topShare: number }) {
  return (
    <div className={s.scale}>
      <div className={s.ramp} />
      <div className={clsx("num", s.ticks)}>
        {scaleTicks(topShare).map(({ share, at }) => (
          <span key={share} style={{ left: `${at * 100}%` }}>
            {share}%
          </span>
        ))}
        <span>{shareLabel(topShare)}</span>
      </div>
    </div>
  );
}

function SelectedCountry({
  heading,
  country: { country, share, artists, top },
  rank,
  total,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  country: Country;
  rank: number;
  total: number;
}) {
  return (
    <section className={s.selected}>
      <h2 ref={heading} tabIndex={-1} className={s.name}>
        {countryName(country)}
      </h2>
      <p className={s.meta}>
        <span className="num">{shareLabel(share)}</span> of your plays ·{" "}
        {plural(artists, "artist")} · number <span className="num">{rank}</span>{" "}
        of <span className="num">{total}</span>
      </p>
      {top.map(artistRow)}
      {artists > top.length && (
        <Link to={`/world-map/artists?country=${country}`} className={s.more}>
          See all {artists.toLocaleString()} artists
        </Link>
      )}
    </section>
  );
}

function Countries({
  countries,
  covered,
  selected,
  hovered,
  onHover,
  onSelect,
}: {
  countries: Country[];
  covered: number;
  selected: Country;
  hovered: string | null;
  onHover: (country: string | null) => void;
  onSelect: (country: string) => void;
}) {
  const [all, setAll] = useState(false);
  return (
    <Section
      title={
        countries.length === 1 ? "1 country" : `${countries.length} countries`
      }>
      <Text element="p" size="normal" greyed className={s.note}>
        {shareLabel(covered)} of your plays are by artists with a known country.
      </Text>
      {countries
        // One selected on the map shows up even when it is further down
        .filter(
          (country, index) => all || index < NB_SHOWN || country === selected,
        )
        .map((country) => (
          <button
            key={country.country}
            type="button"
            className={clsx(
              "no-button",
              s.row,
              hovered === country.country && s.hot,
            )}
            aria-pressed={country === selected}
            onClick={() => onSelect(country.country)}
            onPointerEnter={() => onHover(country.country)}
            onPointerLeave={() => onHover(null)}>
            <span className={s.rowName} title={countryName(country.country)}>
              {countryName(country.country)}
            </span>
            <span className={s.track}>
              <span
                className={s.bar}
                style={{
                  width: `${(country.share / countries[0]!.share) * 100}%`,
                }}
              />
            </span>
            <span className={clsx("num", s.rowShare)}>
              {shareLabel(country.share)}
            </span>
            <span className={s.faces}>
              {country.top.slice(0, 3).map(({ artist }) => (
                <IdealImage
                  key={artist.id}
                  images={artist.images}
                  size={24}
                  alt={artist.name}
                  title={artist.name}
                  className={s.avatar}
                />
              ))}
            </span>
          </button>
        ))}
      {!all && countries.length > NB_SHOWN && (
        <button
          type="button"
          className={clsx("no-button", s.more)}
          onClick={() => setAll(true)}>
          Show all {countries.length}
        </button>
      )}
    </Section>
  );
}
