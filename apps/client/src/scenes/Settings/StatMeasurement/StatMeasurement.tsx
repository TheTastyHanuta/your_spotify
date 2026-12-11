import { useSelector } from "react-redux";

import Section from "../../../components/Section";
import Segmented from "../../../components/Segmented";
import Text from "../../../components/Text";
import { changeStatUnit } from "../../../services/redux/modules/settings/thunk";
import { selectStatMeasurement } from "../../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";

import s from "./index.module.css";

const units = [
  { label: "Plays", value: "number" as const },
  { label: "Listening time", value: "duration" as const },
];

export function StatMeasurement() {
  const dispatch = useAppDispatch();
  const statMeasurement = useSelector(selectStatMeasurement);

  const handleChangeStatMeasurement = (
    newStatUnit: string | null | undefined,
  ) => {
    if (newStatUnit !== "number" && newStatUnit !== "duration") {
      return;
    }
    dispatch(changeStatUnit(newStatUnit ?? "number")).catch(console.error);
  };

  return (
    <Section title="Ranking metric">
      <Text element="span" className={s.marginbottom} size="normal" greyed>
        Rank your top songs, artists and albums by play count or time listened.
      </Text>
      <SettingLine
        left="Rank by"
        right={
          <Segmented
            label="Ranking metric"
            value={statMeasurement}
            options={units}
            onChange={handleChangeStatMeasurement}
          />
        }
      />
    </Section>
  );
}
