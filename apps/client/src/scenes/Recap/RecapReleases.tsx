import { NB_ALL, useParamTab } from "../../components/ListPage";
import { RELEASE_TAB_VALUES, ReleaseList } from "../../components/ReleaseRows";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import { useRecapYear, YearSelect } from "./year";

// All of the year's releases, behind Recap's "See all"
export default function RecapReleases() {
  const yearState = useRecapYear();
  const { year, range } = yearState;
  const [tab, setTab] = useParamTab("tab", RELEASE_TAB_VALUES, "songs");
  const releases = useAPI(
    api.getReleases,
    range.start,
    range.end,
    NB_ALL,
    `${year}-01-01`,
    `${year}-12-31`,
  );
  return (
    <ReleaseList
      title={`Released in ${year}`}
      back={{ to: `/recap?year=${year}`, label: `Recap ${year}` }}
      info={`Songs, albums and singles released in ${year} that you played this year, most played first. A song counts from its earliest version, often the single.`}
      releases={releases}
      tab={tab}
      onTab={setTab}
      when={`in ${year}`}
      hideInterval
      actions={<YearSelect {...yearState} />}
    />
  );
}
