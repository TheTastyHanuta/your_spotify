import { Autocomplete, TextField } from "@mui/material";
import { useSelector } from "react-redux";

import Section from "../../../components/Section";
import Text from "../../../components/Text";
import { changeTimezone } from "../../../services/redux/modules/settings/thunk";
import { selectTimezone } from "../../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";
import { timezones } from "./timezones";

import s from "./index.module.css";

const DEFAULT_VALUE = "follow";
const OPTIONS = [DEFAULT_VALUE, ...timezones];

const browserTimezone = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
})();

export default function Timezone() {
  const dispatch = useAppDispatch();
  const currentTimezone = useSelector(selectTimezone);

  const handleChangeTimezone = (newTimezone: string | null | undefined) => {
    if (!newTimezone || newTimezone === DEFAULT_VALUE) {
      dispatch(changeTimezone(null)).catch(console.error);
      return;
    }
    dispatch(changeTimezone(newTimezone)).catch(console.error);
  };

  const labelFor = (option: string) =>
    option === DEFAULT_VALUE ? "Server default" : option;

  const options =
    currentTimezone !== DEFAULT_VALUE && !OPTIONS.includes(currentTimezone)
      ? [DEFAULT_VALUE, currentTimezone, ...timezones]
      : OPTIONS;

  return (
    <Section title="Timezone">
      <Text element="span" className={s.marginbottom} size="normal" greyed>
        Day and hour boundaries in your stats follow this timezone.
        {browserTimezone ? ` Your browser is set to ${browserTimezone}.` : ""}
      </Text>
      <SettingLine
        left="Timezone"
        right={
          <Autocomplete
            size="small"
            disableClearable
            options={options}
            value={currentTimezone}
            getOptionLabel={labelFor}
            onChange={(_, value) => handleChangeTimezone(value)}
            sx={{ minWidth: 220 }}
            renderInput={(params) => (
              <TextField
                {...params}
                variant="standard"
                placeholder="Search timezone..."
                slotProps={{
                  ...params.slotProps,
                  htmlInput: {
                    ...params.slotProps.htmlInput,
                    "aria-label": "Timezone",
                  },
                }}
              />
            )}
          />
        }
      />
    </Section>
  );
}
