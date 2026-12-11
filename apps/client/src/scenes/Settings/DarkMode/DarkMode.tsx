import Section from "../../../components/Section";
import SettingLine from "../SettingLine";
import DarkModeSwitch from "./DarkModeSwitch";

export default function DarkMode() {
  return (
    <Section title="Appearance">
      <SettingLine left="Theme" right={<DarkModeSwitch />} />
    </Section>
  );
}
