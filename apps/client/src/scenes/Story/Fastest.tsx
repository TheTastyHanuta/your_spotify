import { RowsSkeleton } from "../../components/ItemRow";
import { NB_SHOWN, seeAll } from "../../components/ListPage";
import Section from "../../components/Section";
import Text from "../../components/Text";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import { FASTEST_EMPTY, FASTEST_INFO, fastestRow } from "./rows";

// The artists whose releases get played soonest, over the whole history
export default function Fastest() {
  const fastest = useAPI(api.getFastestArtists, NB_SHOWN + 1);
  return (
    <Section
      title="Fastest on"
      info={FASTEST_INFO}
      link={seeAll(fastest, "/story/fastest")}>
      {!fastest ? (
        <RowsSkeleton />
      ) : fastest.length === 0 ? (
        <Text size="normal" greyed>
          {FASTEST_EMPTY}
        </Text>
      ) : (
        fastest.slice(0, NB_SHOWN).map(fastestRow)
      )}
    </Section>
  );
}
