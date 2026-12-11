import { Input } from "@mui/material";
import { useState } from "react";

import LoadingButton from "../../../components/LoadingButton";
import Section from "../../../components/Section";
import { changeUsername } from "../../../services/redux/modules/user/thunk";
import { User } from "../../../services/redux/modules/user/types";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";

import s from "./index.module.css";

interface AccountInfosProps {
  user: User;
  isPublic: boolean;
}

export default function AccountInfos({ user, isPublic }: AccountInfosProps) {
  const dispatch = useAppDispatch();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const trimmed = name.trim();
  const canSubmit =
    trimmed.length >= 2 && trimmed.length <= 64 && trimmed !== user.username;

  const submit = async (ev: React.SyntheticEvent) => {
    ev.preventDefault();
    if (!canSubmit) {
      return;
    }
    setSaving(true);
    const result = await dispatch(changeUsername(trimmed));
    setSaving(false);
    if (changeUsername.fulfilled.match(result)) {
      setName("");
    }
  };

  return (
    <Section title="Account">
      <SettingLine left="Username" right={user.username} />
      <SettingLine
        left="Account ID"
        right={<span className="num">{user._id}</span>}
      />
      {!isPublic && (
        <form onSubmit={(ev) => void submit(ev)} className={s.root}>
          <Input
            inputProps={{ "aria-label": "New username", maxLength: 64 }}
            placeholder="New username"
            fullWidth
            value={name}
            onChange={(ev) => setName(ev.target.value)}
          />
          <LoadingButton
            type="submit"
            variant="contained"
            loading={saving}
            disabled={!canSubmit}>
            Rename
          </LoadingButton>
        </form>
      )}
    </Section>
  );
}
