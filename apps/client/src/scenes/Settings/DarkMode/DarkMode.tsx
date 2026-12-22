import { useSelector } from "react-redux";

import Section from "../../../components/Section";
import Segmented from "../../../components/Segmented";
import { selectAtmosphere } from "../../../services/redux/modules/user/selector";
import { setAtmosphere } from "../../../services/redux/modules/user/thunk";
import { AtmosphereType } from "../../../services/redux/modules/user/types";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";
import DarkModeSwitch from "./DarkModeSwitch";

export default function DarkMode() {
  const dispatch = useAppDispatch();
  const atmosphere = useSelector(selectAtmosphere);

  return (
    <Section
      title="Appearance"
      info="Atmosphere: Snow lets it snow all the time and shows a sky on Habits for the time of day you listen most. Auto keeps the sky, but only lets it snow for a week after you play Christmas music.">
      <SettingLine left="Theme" right={<DarkModeSwitch />} />
      <SettingLine
        left="Atmosphere"
        right={
          <Segmented<AtmosphereType>
            label="Atmosphere"
            value={atmosphere}
            options={[
              { value: "off", label: "Off" },
              { value: "auto", label: "Auto" },
              { value: "snow", label: "Snow" },
            ]}
            onChange={(value) => {
              dispatch(setAtmosphere(value));
            }}
          />
        }
      />
    </Section>
  );
}
