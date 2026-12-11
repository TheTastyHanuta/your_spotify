import { Button } from "@mui/material";

import Section from "../../../components/Section";
import Text from "../../../components/Text";
import { getSpotifyLogUrl } from "../../../services/tools";
import SettingLine from "../SettingLine";

import settingsStyles from "../index.module.css";

export default function RelogToSpotify() {
  return (
    <Section title="Spotify connection">
      <Text element="p" size="normal" greyed className={settingsStyles.intro}>
        Re-authorize if new plays stop appearing or your Spotify session
        expires.
      </Text>
      <SettingLine
        left="Refresh Spotify connection"
        right={<Button href={getSpotifyLogUrl()}>Reconnect</Button>}
      />
    </Section>
  );
}
