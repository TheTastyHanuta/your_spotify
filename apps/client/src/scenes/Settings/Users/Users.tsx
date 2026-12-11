import { Button } from "@mui/material";
import { useState } from "react";
import { useSelector } from "react-redux";

import Dialog from "../../../components/Dialog";
import LoadingButton from "../../../components/LoadingButton";
import Section from "../../../components/Section";
import Text from "../../../components/Text";
import { AdminAccount } from "../../../services/redux/modules/admin/reducer";
import { selectAccounts } from "../../../services/redux/modules/admin/selector";
import {
  deleteUser,
  setAdmin,
} from "../../../services/redux/modules/admin/thunk";
import { selectUser } from "../../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../../services/redux/tools";
import SettingLine from "../SettingLine";

import s from "./index.module.css";

export default function Users() {
  const dispatch = useAppDispatch();
  const accounts = useSelector(selectAccounts);
  const currentUser = useSelector(selectUser);
  const [targetUser, setTargetUser] = useState<AdminAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

  const adminCount = accounts.filter((account) => account.admin).length;

  const toggleAdmin = (account: AdminAccount) => {
    dispatch(setAdmin({ id: account.id, status: !account.admin })).catch(
      console.error,
    );
  };

  const confirmDelete = async () => {
    if (!targetUser) {
      return;
    }
    setDeleting(true);
    const result = await dispatch(deleteUser({ id: targetUser.id }));
    setDeleting(false);
    if (deleteUser.fulfilled.match(result)) {
      setTargetUser(null);
    }
  };

  return (
    <Section title="Users">
      <Text element="p" size="normal" greyed className={s.intro}>
        Manage administrator access and accounts on this server. At least one
        administrator is required, and you can&apos;t delete your own account.
      </Text>
      {accounts.map((account) => {
        const isSelf = currentUser?._id === account.id;
        const isSoleAdmin = account.admin && adminCount <= 1;
        return (
          <SettingLine
            key={account.id}
            left={
              <span className={s.name}>
                <span>{account.username}</span>
                {isSelf && <span className={s.tag}>(you)</span>}
                {account.admin && <span className={s.tag}>Admin</span>}
              </span>
            }
            right={
              <div className={s.actions}>
                <Button
                  disabled={isSoleAdmin}
                  onClick={() => toggleAdmin(account)}>
                  {account.admin ? "Remove admin" : "Make admin"}
                </Button>
                <Button
                  disabled={isSelf}
                  onClick={() => setTargetUser(account)}>
                  Delete
                </Button>
              </div>
            }
          />
        );
      })}
      <Dialog
        title={targetUser ? `Delete "${targetUser.username}"?` : "Delete user?"}
        open={targetUser !== null}
        onClose={() => !deleting && setTargetUser(null)}>
        <Text element="p" size="normal" className={s.dialogText}>
          This permanently deletes {targetUser?.username}&apos;s account and all
          of their listening history. This cannot be undone.
        </Text>
        <div className={s.dialogActions}>
          <Button onClick={() => setTargetUser(null)} disabled={deleting}>
            Cancel
          </Button>
          <LoadingButton
            loading={deleting}
            onClick={() => void confirmDelete()}
            variant="contained">
            Delete user
          </LoadingButton>
        </div>
      </Dialog>
    </Section>
  );
}
