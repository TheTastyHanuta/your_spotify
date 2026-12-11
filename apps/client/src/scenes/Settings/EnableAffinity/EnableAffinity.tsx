import Section from "../../../components/Section";
import Segmented from "../../../components/Segmented";
import Text from "../../../components/Text";
import { enableAffinity } from "../../../services/redux/modules/settings/thunk";
import { useAppDispatch } from "../../../services/redux/tools";
import { GlobalPreferences } from "../../../services/types";
import SettingLine from "../SettingLine";

import settingsStyles from "../index.module.css";

interface EnableAffinityProps {
  settings: GlobalPreferences;
}

const toggleOptions = [
  { label: "On", value: "on" as const },
  { label: "Off", value: "off" as const },
];

export default function EnableAffinity({ settings }: EnableAffinityProps) {
  const dispatch = useAppDispatch();

  const handleChange = (value: "on" | "off") => {
    const next = value === "on";
    if (next === settings.allowAffinity) {
      return;
    }
    dispatch(enableAffinity(next)).catch(console.error);
  };

  return (
    <Section title="Affinity">
      <Text element="p" size="normal" greyed className={settingsStyles.intro}>
        Let users on this server compare listening taste on the Affinity page.
      </Text>
      <SettingLine
        left="Enable affinity"
        right={
          <Segmented
            label="Enable affinity"
            value={settings.allowAffinity ? "on" : "off"}
            options={toggleOptions}
            onChange={handleChange}
          />
        }
      />
    </Section>
  );
}
