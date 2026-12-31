import Section from "../../../components/Section";
import { SpotifyMe } from "../../../services/types";
import SettingLine from "../SettingLine";

interface SpotifyAccountInfosProps {
  spotifyAccount: SpotifyMe;
}

export default function SpotifyAccountInfos({
  spotifyAccount,
}: SpotifyAccountInfosProps) {
  return (
    <Section title="Linked Spotify account">
      <SettingLine
        left="Spotify ID"
        right={<span className="num">{spotifyAccount.id}</span>}
      />
      {spotifyAccount.email && (
        <SettingLine left="Email" right={spotifyAccount.email} />
      )}
      {spotifyAccount.product && (
        <SettingLine left="Plan" right={spotifyAccount.product} />
      )}
    </Section>
  );
}
