import Section from "../../../components/Section";
import Segmented from "../../../components/Segmented";
import Text from "../../../components/Text";
import { changeRegistrations } from "../../../services/redux/modules/settings/thunk";
import { useAppDispatch } from "../../../services/redux/tools";
import { GlobalPreferences } from "../../../services/types";
import SettingLine from "../SettingLine";

import settingsStyles from "../index.module.css";

interface AllowRegistrationProps {
  settings: GlobalPreferences;
}

const toggleOptions = [
  { label: "On", value: "on" as const },
  { label: "Off", value: "off" as const },
];

export default function AllowRegistration({
  settings,
}: AllowRegistrationProps) {
  const dispatch = useAppDispatch();

  const handleChange = (value: "on" | "off") => {
    const next = value === "on";
    if (next === settings.allowRegistrations) {
      return;
    }
    dispatch(changeRegistrations(next)).catch(console.error);
  };

  return (
    <Section title="New registrations">
      <Text element="p" size="normal" greyed className={settingsStyles.intro}>
        Allow anyone with this server&apos;s URL to create an account using
        their Spotify login.
      </Text>
      <SettingLine
        left="Allow new registrations"
        right={
          <Segmented
            label="Allow new registrations"
            value={settings.allowRegistrations ? "on" : "off"}
            options={toggleOptions}
            onChange={handleChange}
          />
        }
      />
    </Section>
  );
}
